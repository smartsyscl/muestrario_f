import { z } from 'zod';
import { database } from './db';
import { codeDigest, equalDigest, newAccessCode, newAccessSession, sessionDigest } from './balance-access-crypto';
import { customerDeliveryEnabled, previewRecipientAllowed, namedSender } from './email-policy';

const validId = (value: string) => z.uuidv4().safeParse(value).success;
const secret = () => {
  const key = process.env.ORDER_ADMIN_SESSION_SECRET;
  return key && key.length >= 32 ? key : null;
};
export const balanceSessionCookie = 'balance_session';
export const balanceChallengeCookie = 'balance_challenge';
export const balanceCookiePath = (token: string) => '/pagar-saldo/' + token;

export async function hasBalanceAccess(token: string, session?: string) {
  if (!validId(token) || !session || !/^[A-Za-z0-9_-]{43}$/.test(session)) return false;
  const result = await database().query(`SELECT 1 FROM public.balance_access_sessions s
    JOIN public.order_payment_intents i ON i.id=s.intent_id
    WHERE s.session_digest=$1 AND i.token=$2 AND i.purpose='balance' AND s.expires_at>now()`,
    [sessionDigest(session), token]);
  return result.rowCount === 1;
}

export async function sendBalanceCode(token: string): Promise<string | null> {
  const key = secret();
  const api = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!validId(token) || !key || !api || !from || process.env.TRANSACTIONAL_EMAIL_ENABLED !== 'true') return null;
  const client = await database().connect();
  const code = newAccessCode();
  let challenge: string | undefined;
  let recipient: string | undefined;
  try {
    await client.query('BEGIN');
    await client.query(`SELECT o.id FROM public.orders o JOIN public.order_payment_intents i ON i.order_id=o.id
      WHERE i.token=$1 FOR UPDATE OF o`, [token]);
    const { rows: [intent] } = await client.query(`SELECT i.id,o.customer_email FROM public.order_payment_intents i
      JOIN public.orders o ON o.id=i.order_id WHERE i.token=$1 AND i.purpose='balance'
      AND i.status IN ('open','pending','paid','review') FOR UPDATE OF i`, [token]);
    if (!intent || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(intent.customer_email ?? '')) {
      await client.query('ROLLBACK'); return null;
    }
    const address: string = intent.customer_email.trim();
    recipient = address;
    // Preview requires an explicit opt-in for real recipients.
    if (!customerDeliveryEnabled() && !previewRecipientAllowed(address) &&
        address.toLowerCase() !== process.env.EMAIL_TEST_TO?.trim().toLowerCase()) {
      await client.query('ROLLBACK'); return null;
    }
    const { rows: [limit] } = await client.query(`SELECT count(*) FILTER (WHERE created_at>now()-interval '15 minutes')::int AS total,
      coalesce(bool_or(created_at>now()-interval '60 seconds'),false) AS recent
      FROM public.balance_access_challenges WHERE intent_id=$1`, [intent.id]);
    if (limit.total >= 5 || limit.recent) { await client.query('ROLLBACK'); return null; }
    const { rows: [row] } = await client.query(`INSERT INTO public.balance_access_challenges(intent_id,code_digest,expires_at)
      VALUES($1,repeat('0',64),now()+interval '10 minutes') RETURNING id`, [intent.id]);
    challenge = row.id;
    await client.query('UPDATE public.balance_access_challenges SET code_digest=$2 WHERE id=$1',
      [challenge, codeDigest(key, challenge!, code)]);
    await client.query('COMMIT');
  } catch (e) { await client.query('ROLLBACK'); throw e; }
  finally { client.release(); }
  if (!challenge || !recipient) return null;
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(8000),
      headers: { Authorization: 'Bearer ' + api, 'Content-Type': 'application/json',
        'Idempotency-Key': 'balance-code/' + challenge },
      body: JSON.stringify({
        from: namedSender(from, 'Seguridad F de Francisca'), to: [recipient], subject: 'Código para consultar tu saldo · F de Francisca',
        text: 'Tu código de verificación es ' + code + '. Vence en 10 minutos. No lo compartas. Si no lo solicitaste, ignora este mensaje.',
        html: '<p>F de Francisca</p><p>Tu código de verificación es <strong>' + code +
          '</strong>.</p><p>Vence en 10 minutos. No lo compartas. Si no lo solicitaste, ignora este mensaje.</p>'
      })
    });
    if (!response.ok) throw new Error('provider');
    return challenge;
  } catch {
    await database().query('UPDATE public.balance_access_challenges SET consumed_at=now() WHERE id=$1', [challenge]);
    console.error('No se pudo enviar el código de acceso al saldo.');
    return null;
  }
}

export async function verifyBalanceCode(token: string, challenge: string | undefined, code: string) {
  const key = secret();
  if (!key || !validId(token) || !challenge || !validId(challenge) || !/^\d{8}$/.test(code)) return null;
  const client = await database().connect();
  try {
    await client.query('BEGIN');
    await client.query(`SELECT o.id FROM public.orders o JOIN public.order_payment_intents i ON i.order_id=o.id
      WHERE i.token=$1 FOR UPDATE OF o`, [token]);
    const { rows: [row] } = await client.query(`SELECT c.id,c.code_digest,c.attempts,c.intent_id
      FROM public.balance_access_challenges c JOIN public.order_payment_intents i ON i.id=c.intent_id
      WHERE c.id=$1 AND i.token=$2 AND i.purpose='balance' AND c.consumed_at IS NULL
        AND c.expires_at>now() AND c.attempts<5 FOR UPDATE OF c`, [challenge, token]);
    if (!row) { await client.query('ROLLBACK'); return null; }
    const matches = equalDigest(row.code_digest, codeDigest(key, challenge, code));
    await client.query(`UPDATE public.balance_access_challenges SET attempts=attempts+1,
      consumed_at=CASE WHEN $2 OR attempts+1>=5 THEN now() ELSE NULL END WHERE id=$1`, [challenge, matches]);
    if (!matches) { await client.query('COMMIT'); return null; }
    const session = newAccessSession();
    await client.query(`INSERT INTO public.balance_access_sessions(session_digest,intent_id,expires_at)
      VALUES($1,$2,now()+interval '20 minutes')`, [sessionDigest(session), row.intent_id]);
    await client.query('COMMIT');
    return session;
  } catch (e) { await client.query('ROLLBACK'); throw e; }
  finally { client.release(); }
}

export async function endBalanceAccess(session?: string) {
  if (session && /^[A-Za-z0-9_-]{43}$/.test(session))
    await database().query('DELETE FROM public.balance_access_sessions WHERE session_digest=$1', [sessionDigest(session)]);
}

export async function cleanExpiredBalanceAccess() {
  const db = database();
  await db.query("DELETE FROM public.balance_access_sessions WHERE expires_at < now()");
  await db.query("DELETE FROM public.balance_access_challenges WHERE expires_at < now() - interval '1 day'");
}
