import test from 'node:test';
import assert from 'node:assert/strict';
import { communicationEmail } from '../app/communication-email.ts';
import { customerDeliveryEnabled, validEmail } from '../app/email-policy.ts';

test('mensaje manual escapa HTML y conserva saltos de línea', () => {
  const email = communicationEmail('custom', { folio: 25, subject: '<Hola>', body: 'Uno\n<script>alert(1)</script>' }, 'id', 'https://example.com');
  assert.ok(email.html.includes('&lt;script&gt;'));
  assert.ok(email.html.includes('<br>'));
  assert.ok(!email.html.includes('<script>'));
  assert.ok(email.text.includes('Uno\n<script>'));
});

test('aviso del taller enlaza al panel privado', () => {
  const email = communicationEmail('workshop_new', { folio: 25 }, 'abc', 'https://example.com');
  assert.ok(email.text.includes('https://example.com/gestion/pedidos?folio=abc'));
  assert.ok(!email.text.includes('cliente@'));
});

test('valida direcciones de prueba', () => {
  assert.equal(validEmail('test@example.com'), true);
  assert.equal(validEmail('test@example.com\nBcc:other@example.com'), false);
  assert.equal(validEmail(undefined), false);
});
