import { createHmac, timingSafeEqual } from 'node:crypto';

export function mpEnabled() {
  return process.env.MP_SANDBOX === 'true' && process.env.VERCEL_ENV !== 'production' &&
    !!(process.env.MP_ACCESS_TOKEN && process.env.MP_WEBHOOK_SECRET && process.env.MP_COLLECTOR_ID && process.env.MP_BASE_URL?.startsWith('https://'));
}

export function validNotification(id: string, requestId: string, signature: string, secret: string) {
  const parts = Object.fromEntries(signature.split(',').map(part => part.trim().split('=')));
  if (!/^\d+$/.test(id) || !requestId || !/^\d+$/.test(parts.ts ?? '') || !/^[0-9a-f]{64}$/.test(parts.v1 ?? '')) return false;
  const digest = createHmac('sha256', secret).update(`id:${id};request-id:${requestId};ts:${parts.ts};`).digest();
  return timingSafeEqual(digest, Buffer.from(parts.v1,'hex'));
}

export async function mpRequest(path: string, body?: object) {
  const response = await fetch('https://api.mercadopago.com' + path, {
    method: body ? 'POST' : 'GET', cache: 'no-store', signal: AbortSignal.timeout(8000),
    headers: { Authorization: 'Bearer ' + process.env.MP_ACCESS_TOKEN, 'Content-Type':'application/json' },
    ...(body ? {body:JSON.stringify(body)} : {})
  });
  if (!response.ok) {
    console.error('Mercado Pago API', {status: response.status, requestId: response.headers.get('x-request-id')});
    throw new Error('Mercado Pago indisponible');
  }
  return response.json();
}
