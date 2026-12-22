import test from 'node:test';
import assert from 'node:assert/strict';
import { CART_LIMIT, resolveCart } from '../app/cart.ts';
import { orderEmailV7 } from '../app/email-v7.ts';

test('resuelve personalizaciones independientes y calcula precios del catálogo', () => {
  const products = resolveCart([
    { variantId: 'base-mignon', codes: ['0001', '0039'], price: 1 },
    { variantId: 'base-moyen', codes: ['0106'] }
  ]);
  assert.equal(products.length, 2);
  assert.equal(products[0].variant.price, 44990);
  assert.equal(products[1].variant.price, 66990);
  assert.deepEqual(products[1].tones.map(t => t.codigo), ['0106']);
});

test('rechaza carritos vacíos, excesivos o con modelos y tonos inválidos', () => {
  for (const input of [[], [{ variantId: 'custom', codes: ['0001'] }],
    [{ variantId: 'base-mignon', codes: ['0001', '0001'] }],
    [{ variantId: 'base-mignon', codes: ['9999'] }],
    Array.from({ length: CART_LIMIT + 1 }, () => ({ variantId: 'base-mignon', codes: ['0001'] }))]) {
    assert.equal(resolveCart(input), null);
  }
});

test('los correos de fabricación distinguen pedidos con varias lámparas', () => {
  const multi = orderEmailV7('making', { folio: 8, delivery: null, item: null, shipping: null,
    deposit: null, balance: null, product_count: 2 }, 'https://example.com');
  assert.match(multi.subject, /tus lámparas/);
  assert.match(multi.text, /Tus lámparas ya están/);
});

test('el recibo múltiple incluye la selección escapada', () => {
  const email = orderEmailV7('received', { folio: 9, delivery: null, item: null, shipping: null,
    deposit: null, balance: null, product_count: 2,
    products: [{ variant: { modelName: 'Base', name: '<Mignon>' }, tones: [{ nombre: 'Naranjo' }] },
      { variant: { modelName: 'Techo', name: 'Moyen' }, tones: [{ nombre: 'Blanco' }] }]
  }, 'https://example.com');
  assert.match(email.html, /&lt;Mignon&gt;/);
  assert.match(email.text, /Techo · Moyen/);
});
