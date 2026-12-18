'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { allowRequest } from '../request-limit';
import {
  balanceChallengeCookie, balanceCookiePath, balanceSessionCookie, endBalanceAccess,
  sendBalanceCode, verifyBalanceCode
} from '../balance-access';
import { startBalancePayment } from '../balance-payments';

const path = (token: string) => '/pagar-saldo/' + encodeURIComponent(token);
const options = (token: string, maxAge: number) => ({
  httpOnly: true, secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const, path: balanceCookiePath(token), maxAge
});
const valid = (token: string) => z.uuidv4().safeParse(token).success;

export async function requestCode(token: string) {
  if (!valid(token)) redirect('/');
  if (!(await allowRequest(await headers(), 'balance-code'))) redirect(path(token) + '?error=wait');
  let challenge: string | null = null;
  try { challenge = await sendBalanceCode(token); }
  catch { console.error('No se pudo preparar el código de acceso al saldo.'); }
  if (!challenge) redirect(path(token) + '?error=send');
  (await cookies()).set(balanceChallengeCookie, challenge, options(token, 600));
  redirect(path(token) + '?sent=1');
}

export async function confirmCode(token: string, form: FormData) {
  if (!valid(token)) redirect('/');
  if (!(await allowRequest(await headers(), 'balance-verify'))) redirect(path(token) + '?error=wait');
  const jar = await cookies();
  let session: string | null = null;
  try {
    session = await verifyBalanceCode(token, jar.get(balanceChallengeCookie)?.value, String(form.get('code') ?? '').trim());
  } catch { console.error('No se pudo verificar el acceso al saldo.'); }
  if (!session) redirect(path(token) + '?error=code');
  jar.set(balanceSessionCookie, session, options(token, 1200));
  jar.set(balanceChallengeCookie, '', options(token, 0));
  redirect(path(token));
}

export async function payBalance(token: string) {
  if (!valid(token)) redirect('/');
  let url: string | null = null;
  try { url = await startBalancePayment(token, (await cookies()).get(balanceSessionCookie)?.value); }
  catch { console.error('No se pudo iniciar el pago de saldo.'); }
  if (url) redirect(url);
  redirect(path(token) + '?error=payment');
}

export async function closeAccess(token: string) {
  if (!valid(token)) redirect('/');
  const jar = await cookies();
  await endBalanceAccess(jar.get(balanceSessionCookie)?.value);
  jar.set(balanceSessionCookie, '', options(token, 0));
  jar.set(balanceChallengeCookie, '', options(token, 0));
  redirect(path(token));
}
