import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { database } from './db';

// Vercel overwrites x-forwarded-for. Store a keyed digest instead of the IP.
export async function allowRequest(headers: Headers, scope: 'login' | 'orders' | 'balance-code' | 'balance-verify' | 'payment-return') {
  if (process.env.VERCEL_ENV !== 'production' &&
      !(process.env.VERCEL_ENV === 'preview' && scope === 'payment-return')) return true;
  const ip = headers.get('x-vercel-forwarded-for')?.trim();
  const secret = process.env.ORDER_ADMIN_SESSION_SECRET;
  if (!ip || !isIP(ip) || !secret || secret.length < 32) return false;
  const bucket = createHmac('sha256', secret).update(scope + ':' + ip).digest('hex');
  const seconds = scope === 'login' || scope === 'balance-code' ? 900 : 600;
  const limit = scope === 'login' || scope === 'balance-code' ? 8 : 30;
  try {
    const { rows } = await database().query<{ attempts: number }>(
      `INSERT INTO public.request_limits(bucket,window_start,attempts) VALUES($1,now(),1)
       ON CONFLICT(bucket) DO UPDATE SET
         attempts=CASE WHEN request_limits.window_start <= now() - $2 * interval '1 second'
           THEN 1 ELSE least(request_limits.attempts+1,1000) END,
         window_start=CASE WHEN request_limits.window_start <= now() - $2 * interval '1 second'
           THEN now() ELSE request_limits.window_start END
       RETURNING attempts`, [bucket, seconds]);
    return rows[0].attempts <= limit;
  } catch {
    console.error('No se pudo comprobar el límite de solicitudes.');
    return false;
  }
}
