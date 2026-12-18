import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

export function newAccessCode() {
  return randomInt(0, 100000000).toString().padStart(8, '0');
}
export function codeDigest(secret: string, challenge: string, code: string) {
  return createHmac('sha256', secret).update('fdf:balance-code:v1:' + challenge + ':' + code).digest('hex');
}
export function newAccessSession() { return randomBytes(32).toString('base64url'); }
export function sessionDigest(session: string) { return createHash('sha256').update(session).digest('hex'); }
export function equalDigest(a: string, b: string) {
  if (!/^[a-f0-9]{64}$/.test(a) || !/^[a-f0-9]{64}$/.test(b)) return false;
  return timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}
