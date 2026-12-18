import test from 'node:test';
import assert from 'node:assert/strict';
import { emailContentV5, orderEmailV5 } from '../app/email-v5.ts';

const data = {
  folio: 25, item: 44990, shipping: 6000, total: 50990,
  deposit_due: 22495, deposit: 22495, balance: 28495,
  balance_received: 0, delivery: '2027-01-15'
};

test('solicitud y fabricación no exponen importes', () => {
  for (const kind of ['received', 'making', 'schedule']) {
    const content = emailContentV5(kind, data);
    assert.ok(content.rows.every(row => !row.value.includes('CLP')));
  }
});

test('cotización y abono muestran los importes pertinentes', () => {
  assert.deepEqual(emailContentV5('quote', data).rows.map(r => r.label),
    ['Lámpara', 'Despacho', 'Total acordado', 'Primer abono']);
  assert.deepEqual(emailContentV5('deposit', data).rows.map(r => r.label),
    ['Primer abono recibido', 'Saldo pendiente', 'Entrega acordada']);
});

test('solo solicita segundo pago si queda saldo', () => {
  const ready = emailContentV5('ready', data);
  assert.match(ready.body, /segundo y último pago/);
  assert.match(ready.rows[0].value, /28\.495/);
  const paid = emailContentV5('ready', { ...data, balance: 0 });
  assert.doesNotMatch(paid.body, /segundo y último pago/);
  assert.ok(paid.rows.every(row => !row.value.includes('CLP')));
});

test('confirma saldo y no declara pagado un pedido entregado con deuda', () => {
  assert.equal(emailContentV5('balance', { ...data, balance: 0, balance_received: 28495 }).rows[0].label, 'Saldo final recibido');
  assert.match(emailContentV5('delivered', data).body, /pendiente/);
  assert.equal(emailContentV5('delivered', { ...data, balance: 0 }).rows.length, 0);
});

test('HTML escapa datos y conserva imagen y tipografía', () => {
  const email = orderEmailV5('received', { ...data, folio: '<script>' }, 'https://dev.fdefrancisca.cl');
  assert.match(email.html, /&lt;script&gt;/);
  assert.doesNotMatch(email.html, /<script>/);
  assert.match(email.html, /email-workshop-photo\.jpg/);
  assert.match(email.html, /Archivo/);
});
