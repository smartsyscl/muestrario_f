import { createHmac, timingSafeEqual } from 'node:crypto';

export function mpMode(): 'sandbox' | 'production' | null {
  const base = process.env.MP_BASE_URL;
  if (!process.env.MP_ACCESS_TOKEN || !process.env.MP_WEBHOOK_SECRET ||
      !/^\d+$/.test(process.env.MP_COLLECTOR_ID?.trim() ?? '') || !base) return null;
  let url: URL;
  try { url = new URL(base); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null;
  if (process.env.VERCEL_ENV === 'production') {
    return process.env.MP_PRODUCTION_ENABLED === 'true' && process.env.MP_SANDBOX === 'false' &&
      url.origin === 'https://www.fdefrancisca.cl' ? 'production' : null;
  }
  return process.env.MP_SANDBOX === 'true' ? 'sandbox' : null;
}

export function mpEnabled() { return mpMode() !== null; }

export function isOrderId(id: string) {
  return mpMode() === 'sandbox' ? /^ORDTST[A-Z0-9]+$/.test(id) :
    mpMode() === 'production' && /^ORD(?!TST)[A-Z0-9]+$/.test(id);
}

export function validCheckoutUrl(value: string, id: string) {
  try {
    const url = new URL(value);
    return isOrderId(id) && /^https:\/\/(www|sandbox)\.mercadopago\.(cl|com)$/.test(url.origin) &&
      (mpMode() !== 'production' || url.hostname === 'www.mercadopago.cl') &&
      !url.username && !url.password && url.pathname.startsWith('/checkout/') &&
      url.searchParams.get('order_id') === id;
  } catch { return false; }
}

export function validNotification(id: string, requestId: string, signature: string, secret: string) {
  const parts = Object.fromEntries(signature.split(',').map(part => part.trim().split('=')));
  if (!(/^\d+$/.test(id) || isOrderId(id)) || !requestId || !/^\d+$/.test(parts.ts ?? '') || !/^[0-9a-f]{64}$/.test(parts.v1 ?? '')) return false;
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
  function invalid(field: string) {
    console.warn('MP validación de orden', { field, id });
    return null;
  }
  if (!isOrderId(id) || order?.id !== id) return invalid('id');
  if (order.live_mode != null && order.live_mode !== (mpMode() === 'production')) return invalid('live_mode');
  const currency = order.currency ?? order.currency_id;
  if (!currency) return invalid('currency_missing');
  if (currency !== 'CLP' || (order.currency_id != null && order.currency_id !== currency))
    return invalid('currency_mismatch');
  const seller = order.user_id ?? order.collector_id;
  if (seller == null) return invalid('user_id_missing');
  const expected = process.env.MP_COLLECTOR_ID?.trim() ?? '';
  if (!/^\d+$/.test(expected)) return invalid('MP_COLLECTOR_ID_format');
  if (order.collector_id != null && String(order.collector_id) !== String(seller))
    return invalid('order_seller_conflict');
  if (String(seller) !== expected) {
    console.warn('MP validación de orden', {
      field: 'MP_COLLECTOR_ID_mismatch', id,
      configuredSuffix: expected.slice(-4),
      orderSuffix: String(seller).slice(-4),
      environment: process.env.VERCEL_ENV,
      branch: process.env.VERCEL_GIT_COMMIT_REF
    });
    return null;
  }
  const amount = Number(order.total_amount);
  if (!Number.isSafeInteger(amount) || amount <= 0) return invalid('total_amount');
  const payments = order.transactions?.payments;
  const payment = Array.isArray(payments) && payments.length === 1 ? payments[0] : undefined;
  const attempts = Array.isArray(payments) ? payments : [];
  const declined = ['failed', 'rejected', 'declined'];
  const allDeclined = attempts.length > 0 && attempts.every(item => declined.includes(item?.status));
  const reviewing = attempts.some(item =>
    ['pending','in_process','processing','in_review','authorized'].includes(item?.status));
  const rejected = Number(order.total_paid_amount ?? 0) === 0 &&
    ((declined.includes(order.status) && (!attempts.length || allDeclined)) ||
      (['created', 'action_required'].includes(order.status) && allDeclined));
  if (!rejected && order.status !== 'processed') {
    console.info('MP estado de orden', {
      status: order.status, detail: order.status_detail,
      attempts: attempts.map(item => [item?.status, item?.status_detail]).slice(-3)
    });
  }
  const credited = payment?.status_detail === 'accredited' &&
    ['processed', 'approved'].includes(payment.status) && Number(payment.paid_amount) === amount;
  const paid = order.total_paid_amount == null ? credited : Number(order.total_paid_amount) === amount;
  const approved = order.status === 'processed' && paid &&
    (order.status_detail === 'accredited' || (order.status_detail == null && credited));
  const approvedAt = payment?.date_approved ?? order.date_approved ?? order.last_updated_date ?? order.date_last_updated;
  if (approved && !Number.isFinite(Date.parse(approvedAt))) return invalid('approval_date');
  const adverse = ['refunded', 'partially_refunded', 'charged_back', 'in_mediation']
    .find(status => order.status === status || order.status_detail === status);
  return {
    id, live_mode: mpMode() === 'production', collector_id: seller, currency_id: currency,
    external_reference: order.external_reference, transaction_amount: amount,
    status: adverse ? 'order_' + adverse : approved ? 'approved' : rejected ? 'order_rejected' : reviewing ? 'order_pending' : 'order_' + order.status,
    date_approved: approved ? approvedAt : null
  };
}
