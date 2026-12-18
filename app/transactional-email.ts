import { after } from 'next/server';
import { database } from './db';
import { formatClp } from './lamparas';
import { orderEmailHtml } from './email-design';

const templates: Record<string, [string, string]> = {
  received: ['Recibimos tu solicitud', 'El taller revisará tu pedido. Conserva tu folio para consultarlo.'],
  quote: ['Tu cotización está lista', 'El taller confirmó el importe de tu pedido. Te contactaremos para coordinar el abono.'],
  deposit: ['Abono confirmado', 'Tu abono quedó registrado y el pedido está en la agenda del taller.'],
  making: ['Comenzó la fabricación', 'Estamos trabajando en tu lámpara.'],
  ready: ['Tu lámpara está lista', 'El taller coordinará contigo la entrega y el saldo pendiente.'],
  delivered: ['Pedido entregado', 'Gracias por elegir F de Francisca.'],
  schedule: ['Nueva fecha de entrega', 'El taller actualizó la fecha de entrega de tu pedido.']
};

type EmailRow = {
  id: string; recipient: string; template: string; attempts: number; template_version?: number;
  data: { folio: string | number; delivery: string | null; item: number | null;
    shipping: number | null; deposit: number | null; balance: number | null };
};

function emailConfiguration() {
  if (process.env.TRANSACTIONAL_EMAIL_ENABLED !== 'true' ||
      !process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return null;
  const start = process.env.EMAIL_SEND_AFTER;
  if (!start || !Number.isFinite(Date.parse(start))) return null;
  const production = process.env.VERCEL_ENV === 'production';
  // Preview sends only to a designated test inbox.
  const testTo = process.env.EMAIL_TEST_TO;
  if (!production && (!testTo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testTo))) return null;
  return { key: process.env.RESEND_API_KEY, from: process.env.EMAIL_FROM, start, testTo: production ? undefined : testTo };
}

function message(row: EmailRow) {
  const [title, body] = templates[row.template];
  const lines = ['F de Francisca', title, 'Pedido FF-' + row.data.folio, '', body];
  const money = (n: number) => formatClp.format(n) + ' CLP';
  const rows: { label: string; value: string }[] = [];
  if (row.data.item != null) rows.push({ label: 'Lámpara', value: money(row.data.item) });
  if (row.data.shipping != null) rows.push({ label: 'Despacho', value: money(row.data.shipping) });
  if (row.data.deposit != null) rows.push({ label: 'Abono', value: money(row.data.deposit) });
  if (row.data.balance != null) rows.push({ label: 'Saldo', value: money(row.data.balance) });
  if (row.data.delivery) rows.push({ label: 'Fecha de entrega', value: row.data.delivery });
  if (row.data.item != null) lines.push('Lámpara: ' + money(row.data.item));
  if (row.data.shipping != null) lines.push('Entrega: ' + money(row.data.shipping));
  if (row.data.deposit != null) lines.push('Abono: ' + money(row.data.deposit));
  if (row.data.balance != null) lines.push('Saldo: ' + money(row.data.balance));
  if (row.data.delivery) lines.push('Fecha de entrega: ' + row.data.delivery);
  return {
    subject: title + ' · FF-' + row.data.folio,
    text: lines.join('\n'),
    ...(row.template_version === 2 ? { html: orderEmailHtml({ title, body, folio: row.data.folio, rows }) } : {})
  };
}

export async function deliverEmails(limit = 10) {
  const config = emailConfiguration();
  if (!config) return { sent: 0, failed: 0, configuration: false, reason: 'config' };
  const db = database();
  // An uncertain request older than the provider's idempotency window needs review.
  await db.query(`UPDATE public.transactional_emails SET needs_review=true, lease_until=NULL
    WHERE sent_at IS NULL AND first_attempt_at < now() - interval '23 hours'
      AND (lease_until IS NULL OR lease_until < now()) AND created_at >= $1::timestamptz`, [config.start]);
  let sent = 0;
  let failed = 0;
  let reason = '';
  for (let i = 0; i < limit; i++) {
    const { rows: [row] } = await db.query<EmailRow>(`WITH candidate AS (
      SELECT id FROM public.transactional_emails
      WHERE sent_at IS NULL AND NOT needs_review AND next_attempt_at <= now() AND created_at >= $1::timestamptz
        AND (lease_until IS NULL OR lease_until < now())
      ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1
    ) UPDATE public.transactional_emails e SET lease_until=now()+interval '2 minutes',
      first_attempt_at=coalesce(first_attempt_at,now()), attempts=attempts+1
      FROM candidate WHERE e.id=candidate.id RETURNING e.*`, [config.start]);
    if (!row) break;
    let failure = 'processing';
    try {
      const content = message(row);
      failure = 'network';
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST', signal: AbortSignal.timeout(8000),
        headers: { Authorization: 'Bearer ' + config.key, 'Content-Type': 'application/json',
          'Idempotency-Key': 'order-email/' + row.id },
        body: JSON.stringify({ from: config.from, to: [config.testTo ?? row.recipient], ...content })
      });
      if (!response.ok) {
        failure = 'resend_http_' + response.status;
        throw new Error('provider');
      }
      failure = 'response';
      const result = await response.json();
      if (typeof result.id !== 'string') throw new Error('provider');
      failure = 'database';
      await db.query(`UPDATE public.transactional_emails SET sent_at=now(),provider_id=$2,
        lease_until=NULL WHERE id=$1`, [row.id, result.id]);
      sent++;
    } catch {
      failed++;
      reason = failure;
      console.error('Correo transaccional no enviado', { id: row.id, reason: failure });
      await db.query(`UPDATE public.transactional_emails SET lease_until=NULL,
        next_attempt_at=now()+interval '5 minutes', needs_review=(attempts >= 8)
        WHERE id=$1 AND sent_at IS NULL`, [row.id]);
    }
  }
  return { sent, failed, configuration: true, reason };
}

export function scheduleEmailDelivery() {
  if (!emailConfiguration()) return;
  after(async () => {
    try { await deliverEmails(1); } catch { console.error('No se pudo procesar la cola de correos.'); }
  });
}
