import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { validAdminPassword } from './credentials.ts';

const options = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const derive = (password: string, salt: string) => new Promise<Buffer>((resolve, reject) => {
  scrypt(password, salt, 64, options, (error, key) => error ? reject(error) : resolve(key));
});

export async function hashAdminPassword(password: string) {
  if (!validAdminPassword(password) || password.length < 12 || password.length > 128) throw new Error('Contraseña inválida');
  const salt = randomBytes(16).toString('hex');
  const key = await derive(password, salt);
  return 'scrypt-v1$' + salt + '$' + key.toString('hex');
}

export async function checkAdminPassword(password: string, stored: string) {
  const match = /^scrypt-v1\$([a-f0-9]{32})\$([a-f0-9]{128})$/.exec(stored);
  if (!match || password.length > 128) return false;
  const key = await derive(password, match[1]);
  return timingSafeEqual(key, Buffer.from(match[2], 'hex'));
}
