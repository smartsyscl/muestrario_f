import { createHmac, timingSafeEqual } from 'node:crypto';

export function mpEnabled() {
  return process.env.MP_SANDBOX === 'true' && process.env.VERCEL_ENV !== 'production' &&
    !!(process.env.MP_ACCESS_TOKEN && process.env.MP_WEBHOOK_SECRET && process.env.MP_COLLECTOR_ID && process.env.MP_BASE_URL?.startsWith('https://'));
}

export function validNotification(id: string, requestId: string, signature: string, secret: string) {
  const parts = Object.fromEntries(signature.split(',').map(part => part.trim().split('=')));
  if (!/^(?:\d+|ORDTST[A-Z0-9]+)$/i.test(id) || !requestId || !/^\d+$/.test(parts.ts ?? '') || !/^[0-9a-f]{64}$/.test(parts.v1 ?? '')) return false;
  const digest = createHmac('sha256', secret).update(`id:${id.toLowerCase()};request-id:${requestId};ts:${parts.ts};`).digest();
  return timingSafeEqual(digest, Buffer.from(parts.v1,'hex'));
}

export async function mpRequest(path: string, body?: object, key?: string) {
  const response = await fetch('https://api.mercadopago.com' + path, {
    method: body ? 'POST' : 'GET', cache: 'no-store', signal: AbortSignal.timeout(8000),
    headers: { ...(key ? {'X-Idempotency-Key':key} : {}), Authorization: 'Bearer ' + process.env.MP_ACCESS_TOKEN, 'Content-Type':'application/json' },
    ...(body ? {body:JSON.stringify(body)} : {})
  });
  if (!response.ok) {
    console.error('Mercado Pago API', {status: response.status, requestId: response.headers.get('x-request-id')});
    throw new Error('Mercado Pago indisponible');
  }
  return response.json();
}


export function orderPayment(order: any, id: string) {
  if (!/^ORDTST[A-Z0-9]+$/.test(id) || order.id !== id || order.live_mode === true ||
      order.currency !== 'CLP' || String(order.user_id) !== process.env.MP_COLLECTOR_ID) return null;
  const amount = Number(order.total_amount);
  if (!Number.isSafeInteger(amount) || amount <= 0) return null;
  const payments = order.transactions?.payments;
  const payment = Array.isArray(payments) && payments.length === 1 ? payments[0] : undefined;
  const credited = payment?.status_detail === 'accredited' &&
    ['processed', 'approved'].includes(payment.status) && Number(payment.paid_amount) === amount;
  const paid = order.total_paid_amount == null ? credited : Number(order.total_paid_amount) === amount;
  const approved = order.status === 'processed' && paid &&
    (order.status_detail === 'accredited' || (order.status_detail == null && credited));
  if (approved && !Number.isFinite(Date.parse(order.last_updated_date))) return null;
  return {
    id, live_mode: false, collector_id: order.user_id, currency_id: order.currency,
    external_reference: order.external_reference, transaction_amount: amount,
    status: approved ? 'approved' : 'order_' + order.status,
    date_approved: approved ? order.last_updated_date : null
  };
}
