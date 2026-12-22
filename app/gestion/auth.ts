import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { allowRequest } from '../request-limit';
import { database } from '../db';
import { validEmail, namedSender } from '../email-policy';
import { newAccessCode } from '../balance-access-crypto';
import { z } from 'zod';

import { adminConfigurationIssue, validAdminPassword } from './credentials';
import { checkAdminPassword, hashAdminPassword } from './password';

const cookieName = 'gestion_session';
const challengeCookie = 'gestion_challenge';
const durationSeconds = 8 * 60 * 60;

export function configurationIssue() {
  return adminConfigurationIssue(process.env.ORDER_ADMIN_PASSWORD, process.env.ORDER_ADMIN_SESSION_SECRET) ||
    (!validEmail(process.env.ADMIN_LOGIN_EMAIL?.trim()) || !process.env.RESEND_API_KEY || !process.env.EMAIL_FROM
      ? 'El acceso al taller requiere configurar la verificación por correo.' : null);
}

function equal(left: string, right: string) {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(left), digest(right));
}

function sign(expiration: string, password: string) {
  return createHmac('sha256', process.env.ORDER_ADMIN_SESSION_SECRET!).update(`gestion-session:v2:${expiration}:`).update(password).digest('base64url');
}

function challengeDigest(id: string, code: string) {
  return createHmac('sha256', process.env.ORDER_ADMIN_SESSION_SECRET!).update(`gestion-code:v1:${id}:${code}`).digest('hex');
}

const cookieOptions = () => ({ httpOnly: true, secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const, path: '/gestion' });

async function accountPassword() {
  const { rows } = await database().query<{ password_hash: string | null }>(
    'SELECT password_hash FROM public.admin_account WHERE singleton');
  if (!rows[0]) throw new Error('Cuenta no disponible');
  return rows[0].password_hash;
}

export async function authorizedAdmin() {
  const password = process.env.ORDER_ADMIN_PASSWORD;
  const session = (await cookies()).get(cookieName)?.value;
  if (!password || configurationIssue() !== null || !session || !/^\d{10}\.[\w-]{43}$/.test(session)) return false;
  try {
    const credential = await accountPassword() ?? password;
    const [expiration, signature] = session.split('.');
    return Number(expiration) > Math.floor(Date.now() / 1000) && equal(signature, sign(expiration, credential));
  } catch { return false; }
}

export async function startAdminSession(username: FormDataEntryValue | null, input: FormDataEntryValue | null) {
  if (!(await allowRequest(await headers(), 'login'))) return 'limitado';
  const password = process.env.ORDER_ADMIN_PASSWORD;
  if (!password || configurationIssue() !== null || username !== 'gestion' || typeof input !== 'string' || input.length > 128) return 'acceso';
  try {
    const stored = await accountPassword();
    if (!(stored ? await checkAdminPassword(input, stored) : equal(input, password))) return 'acceso';
  } catch { return 'base'; }
  return issueAdminChallenge('login');
}

export async function requestPasswordReset() {
  if (configurationIssue() || !(await allowRequest(await headers(), 'login'))) return 'limitado';
  return issueAdminChallenge('reset');
}

async function issueAdminChallenge(purpose: 'login' | 'reset') {
  const id = randomUUID();
  const code = newAccessCode();
  const client = await Promise.resolve().then(() => database().connect()).catch(() => null);
  if (!client) { console.error('Acceso taller: conexión de base no disponible.'); return 'base'; }
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(72638142)");
    const recent = await client.query("SELECT 1 FROM public.admin_email_challenges WHERE purpose=$1 AND created_at > now()-interval '60 seconds' LIMIT 1", [purpose]);
    if (recent.rowCount) { await client.query('ROLLBACK'); return 'espera'; }
    await client.query("DELETE FROM public.admin_email_challenges WHERE expires_at < now()-interval '1 day'");
    await client.query("UPDATE public.admin_email_challenges SET consumed_at=now() WHERE consumed_at IS NULL AND purpose=$1", [purpose]);
    await client.query(`INSERT INTO public.admin_email_challenges(id,code_digest,expires_at,purpose)
      VALUES($1,$2,now()+interval '10 minutes',$3)`, [id, challengeDigest(id, code), purpose]);
    await client.query('COMMIT');
  } catch {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Acceso taller: no se pudo preparar el código. Revisar migración 019.');
    return 'base';
  }
  finally { client.release(); }
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(8000),
      headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json',
        'Idempotency-Key': 'admin-login/' + id },
      body: JSON.stringify({ from: namedSender(process.env.EMAIL_FROM, 'Seguridad F de Francisca'), to: [process.env.ADMIN_LOGIN_EMAIL!.trim()],
        subject: purpose === 'reset' ? 'Restablecer contraseña · F de Francisca' : 'Código de acceso al taller · F de Francisca',
        text: `Tu código para ${purpose === 'reset' ? 'restablecer la contraseña' : 'acceder al taller'} es ${code}. Vence en 10 minutos. No lo compartas.` })
    });
    if (!response.ok) {
      console.error('Acceso taller: Resend rechazó el envío.', { status: response.status });
      throw new Error('Correo no disponible');
    }
    (await cookies()).set(challengeCookie, id, { ...cookieOptions(), maxAge: 600 });
    return 'codigo';
  } catch {
    await database().query('UPDATE public.admin_email_challenges SET consumed_at=now() WHERE id=$1', [id]).catch(() => {});
    console.error('Acceso taller: no se pudo enviar el código por correo.');
    return 'correo';
  }
}

export async function verifyAdminCode(code: FormDataEntryValue | null) {
  if (configurationIssue() || !(await allowRequest(await headers(), 'admin-verify'))) return false;
  const jar = await cookies();
  const id = jar.get(challengeCookie)?.value;
  if (!id || !z.uuidv4().safeParse(id).success || typeof code !== 'string' || !/^\d{8}$/.test(code)) return false;
  try {
    const { rows } = await database().query(`UPDATE public.admin_email_challenges
      SET attempts=attempts+1, consumed_at=CASE WHEN code_digest=$2 OR attempts>=4 THEN now() ELSE NULL END
      WHERE id=$1 AND purpose='login' AND consumed_at IS NULL AND expires_at>now() AND attempts<5
      RETURNING code_digest=$2 AS matches`, [id, challengeDigest(id, code)]);
    if (!rows[0]?.matches) return false;
    const password = await accountPassword() ?? process.env.ORDER_ADMIN_PASSWORD!;
    const expiration = String(Math.floor(Date.now() / 1000) + durationSeconds);
    jar.set(cookieName, `${expiration}.${sign(expiration, password)}`, { ...cookieOptions(), maxAge: durationSeconds });
    jar.set(challengeCookie, '', { ...cookieOptions(), maxAge: 0 });
    return true;
  } catch { return false; }
}

export async function resetAdminPassword(code: FormDataEntryValue | null, password: FormDataEntryValue | null) {
  if (configurationIssue() || !(await allowRequest(await headers(), 'admin-verify'))) return false;
  const jar = await cookies();
  const id = jar.get(challengeCookie)?.value;
  if (!id || !z.uuidv4().safeParse(id).success || typeof code !== 'string' || !/^\d{8}$/.test(code) ||
      typeof password !== 'string' || !validAdminPassword(password) || password.length < 12 || password.length > 128) return false;
  try {
    const { rows } = await database().query<{ matches: boolean }>(`UPDATE public.admin_email_challenges
      SET attempts=attempts+1, consumed_at=CASE WHEN code_digest=$2 OR attempts>=4 THEN now() ELSE NULL END
      WHERE id=$1 AND purpose='reset' AND consumed_at IS NULL AND expires_at>now() AND attempts<5
      RETURNING code_digest=$2 AS matches`, [id, challengeDigest(id, code)]);
    if (!rows[0]?.matches) return false;
    const hash = await hashAdminPassword(password);
    const client = await database().connect();
    try {
      await client.query('BEGIN');
      await client.query('UPDATE public.admin_account SET password_hash=$1, updated_at=now() WHERE singleton', [hash]);
      await client.query("UPDATE public.admin_email_challenges SET consumed_at=now() WHERE consumed_at IS NULL");
      await client.query('COMMIT');
    } catch (error) { await client.query('ROLLBACK').catch(() => {}); throw error; }
    finally { client.release(); }
    jar.set(challengeCookie, '', { ...cookieOptions(), maxAge: 0 });
    jar.set(cookieName, '', { ...cookieOptions(), maxAge: 0 });
    return true;
  } catch { return false; }
}

export async function endAdminSession() {
  (await cookies()).set(cookieName, '', { path: '/gestion', maxAge: 0 });
  (await cookies()).set(challengeCookie, '', { path: '/gestion', maxAge: 0 });
}
