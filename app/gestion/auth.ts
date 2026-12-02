import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

const cookieName = 'gestion_session';
const durationSeconds = 8 * 60 * 60;

export function adminConfigured() {
  return (process.env.ORDER_ADMIN_PASSWORD?.length ?? 0) >= 32;
}

function equal(left: string, right: string) {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(left), digest(right));
}

function sign(expiration: string, password: string) {
  return createHmac('sha256', password).update(`gestion-session:${expiration}`).digest('base64url');
}

export async function authorizedAdmin() {
  const password = process.env.ORDER_ADMIN_PASSWORD;
  const session = (await cookies()).get(cookieName)?.value;
  if (!password || !adminConfigured() || !session || !/^\d{10}\.[\w-]{43}$/.test(session)) return false;
  const [expiration, signature] = session.split('.');
  return Number(expiration) > Math.floor(Date.now() / 1000) && equal(signature, sign(expiration, password));
}

export async function startAdminSession(username: FormDataEntryValue | null, input: FormDataEntryValue | null) {
  const password = process.env.ORDER_ADMIN_PASSWORD;
  if (!password || !adminConfigured() || username !== 'gestion' || typeof input !== 'string' || !equal(input, password)) {
    return false;
  }
  const expiration = String(Math.floor(Date.now() / 1000) + durationSeconds);
  (await cookies()).set(cookieName, `${expiration}.${sign(expiration, password)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: durationSeconds,
    path: '/gestion'
  });
  return true;
}

export async function endAdminSession() {
  (await cookies()).set(cookieName, '', { path: '/gestion', maxAge: 0 });
}
