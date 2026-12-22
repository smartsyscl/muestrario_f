import test from 'node:test';
import assert from 'node:assert/strict';
import { communicationEmail } from '../app/communication-email.ts';
import { validEmail, previewRecipientAllowed, namedSender } from '../app/email-policy.ts';

test('separa el nombre visible sin cambiar el buzón remitente', () => {
  assert.equal(namedSender('Pedidos <no-reply@fdefrancisca.cl>', 'F de Francisca'), 'F de Francisca <no-reply@fdefrancisca.cl>');
  assert.throws(() => namedSender('bad@example.com\nBcc:other@example.com', 'F de Francisca'));
});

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

test('aviso incluye contacto, entrega y pago sin inventar abonos', () => {
  const email = communicationEmail('workshop_new', { folio: 26, customer_name: '<María>',
    customer_email: 'm@example.com', customer_phone: '+56912345678', created: '18/12/2026 10:00',
    lamp: { modelName: 'Cilíndrica', name: 'Petit' }, tones: [{ nombre: 'Rosa' }],
    delivery_info: { method: 'shipping', address: 'Calle 1', commune: 'Valdivia', region: 'Los Ríos' }, paid: 0
  }, 'abc', 'https://example.com');
  assert.ok(email.html.includes('&lt;María&gt;'));
  for (const value of ['m@example.com', '+56912345678', 'Valdivia', 'Los Ríos', 'Petit', 'Sin pago registrado'])
    assert.ok(email.text.includes(value));
});

test('valida direcciones de prueba', () => {
  assert.equal(validEmail('test@example.com'), true);
  assert.equal(validEmail('test@example.com\nBcc:other@example.com'), false);
  assert.equal(validEmail(undefined), false);
});

test('lista de Preview autoriza solo direcciones explícitas y falla cerrada', () => {
  const env = { ...process.env };
  try {
    process.env.VERCEL_ENV = 'preview';
    process.env.EMAIL_DELIVERY_MODE = 'allowlist';
    process.env.EMAIL_ALLOWED_TO = 'fran@example.com, test@example.com';
    assert.equal(previewRecipientAllowed('FRAN@example.com'), true);
    assert.equal(previewRecipientAllowed('other@example.com'), false);
    process.env.EMAIL_ALLOWED_TO += ',invalid';
    assert.equal(previewRecipientAllowed('fran@example.com'), false);
    process.env.VERCEL_ENV = 'production';
    assert.equal(previewRecipientAllowed('fran@example.com'), false);
  } finally { process.env = env; }
});
