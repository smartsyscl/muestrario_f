import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Resolve the extensionless import used by Next's bundler.
registerHooks({ resolve(specifier, context, next) {
  if (specifier === './email-v5' && context.parentURL?.endsWith('/email-v6.ts'))
    return next('./email-v5.ts', context);
  return next(specifier, context);
} });
const { orderEmailV6 } = await import('../app/email-v6.ts');
const data = {
  folio: 25, delivery: '2027-01-15', item: 44990, shipping: 6000,
  deposit: 22495, balance: 28495, payment_token: '00000000-0000-4000-8000-000000000001'
};
test('correo listo incluye enlace al saldo en HTML y texto', () => {
  const email = orderEmailV6('ready', data, 'https://dev.fdefrancisca.cl');
  const url = 'https://dev.fdefrancisca.cl/pagar-saldo/' + data.payment_token;
  assert.ok(email.html.includes('href="' + url + '"'));
  assert.ok(email.text.includes(url));
  assert.doesNotMatch(email.text, /El taller te contactará para indicar cómo/);
});
test('no hay enlace de cobro para pedidos pagados o sin token', () => {
  const paid = orderEmailV6('ready', { ...data, balance: 0, payment_token: null }, 'https://dev.fdefrancisca.cl');
  assert.doesNotMatch(paid.html, /\/pagar-saldo\//);
  assert.doesNotMatch(orderEmailV6('deposit', data, 'https://dev.fdefrancisca.cl').html, /\/pagar-saldo\//);
});
