import { after } from 'next/server';
import { database } from './db';
import { formatClp } from './lamparas';
import { emailAssetOrigin, orderEmailHtml, orderEmailHtmlV3, orderEmailHtmlV4 } from './email-design';
import { emailTemplates } from './email-content';
import { orderEmailV5, type EmailData } from './email-v5';
import { orderEmailV6 } from './email-v6';
import { orderEmailV7 } from './email-v7';
import { customerDeliveryEnabled, validEmail, previewAllowedAddresses, namedSender } from './email-policy';
import { communicationEmail } from './communication-email';



type EmailRow = {
  id: string; recipient: string; template: string; attempts: number; template_version?: number;
  data: EmailData & { subject?: string; body?: string }; order_id: string;
};

function emailConfiguration() {
  if (process.env.TRANSACTIONAL_EMAIL_ENABLED !== 'true' ||
      !process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return null;
  const start = process.env.EMAIL_SEND_AFTER;
  if (!start || !Number.isFinite(Date.parse(start))) return null;
  const production = customerDeliveryEnabled();
  const testTo = process.env.EMAIL_TEST_TO;
  if (!production && process.env.EMAIL_DELIVERY_MODE !== 'allowlist' && !validEmail(testTo)) return null;
  const allowed = previewAllowedAddresses();
  if (!production && process.env.EMAIL_DELIVERY_MODE === 'allowlist' && !allowed.length) return null;
  // Preview holds messages for unapproved recipients. Never rewrite the recipient.
  const recipients = production ? null : allowed.length ? allowed : [testTo!.trim().toLowerCase()];
  return { key: process.env.RESEND_API_KEY, from: process.env.EMAIL_FROM, start, recipients };
}

function message(row: EmailRow) {
  if (row.template === 'custom' || row.template === 'workshop_new') {
    return communicationEmail(row.template, row.data, row.order_id, emailAssetOrigin());
  }
  if (row.template_version === 6 && (row.data.product_count ?? 1) > 1)
    return orderEmailV7(row.template, row.data, emailAssetOrigin());
  if (row.template_version === 6) return orderEmailV6(row.template, row.data, emailAssetOrigin());
  if (row.template_version === 5) return orderEmailV5(row.template, row.data, emailAssetOrigin());
  const [title, body] = emailTemplates[row.template];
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
    ...(row.template_version === 2 ? { html: orderEmailHtml({ title, body, folio: row.data.folio, rows }) } : {}),
    ...(row.template_version === 3 ? { html: orderEmailHtmlV3(
      { title, body, folio: row.data.folio, rows }, row.template,
      emailAssetOrigin()
    ) } : {}),
    ...(row.template_version === 4 ? { html: orderEmailHtmlV4(
      { title, body, folio: row.data.folio, rows }, row.template,
      emailAssetOrigin()
    ) } : {})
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
        AND ($2::text[] IS NULL OR lower(trim(recipient)) = ANY($2::text[]))
        AND (lease_until IS NULL OR lease_until < now())
      ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1
    ) UPDATE public.transactional_emails e SET lease_until=now()+interval '2 minutes',
      first_attempt_at=coalesce(first_attempt_at,now()), attempts=attempts+1
      FROM candidate WHERE e.id=candidate.id RETURNING e.*`, [config.start, config.recipients]);
    if (!row) break;
    let failure = 'processing';
    try {
      const content = message(row);
      failure = 'network';
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST', signal: AbortSignal.timeout(8000),
        headers: { Authorization: 'Bearer ' + config.key, 'Content-Type': 'application/json',
          'Idempotency-Key': 'order-email/' + row.id },
        body: JSON.stringify({ from: namedSender(config.from, row.template === 'workshop_new' ? 'Nuevo pedido · F de Francisca' : 'F de Francisca'),
          to: [row.recipient], ...content })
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
    try { await deliverEmails(10); } catch { console.error('No se pudo procesar la cola de correos.'); }
  });
}
