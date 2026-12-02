import { createHash, timingSafeEqual } from 'node:crypto';

export function adminConfigured() {
  return (process.env.ORDER_ADMIN_PASSWORD?.length ?? 0) >= 32;
}

export function authorizedAdmin(authorization: string | null) {
  const password = process.env.ORDER_ADMIN_PASSWORD;
  if (!password || !adminConfigured() || !authorization?.startsWith('Basic ')) return false;
  const encoded = authorization.slice(6);
  if (encoded.length > 1024 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) return false;
  const digest = (value: Buffer | string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(Buffer.from(encoded, 'base64')), digest(`gestion:${password}`));
}
