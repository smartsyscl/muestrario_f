import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { validNotification } from '../app/mercadopago.ts';

test('verifica la firma y la relación entre el pago y la notificación', () => {
  const secret = 'test-only';
  const signature = createHmac('sha256',secret).update('id:123;request-id:event;ts:456;').digest('hex');
  const header = 'ts=456,v1='+signature;
  assert.equal(validNotification('123','event',header,secret),true);
  assert.equal(validNotification('124','event',header,secret),false);
  assert.equal(validNotification('123','other',header,secret),false);
  assert.equal(validNotification('123','event','',secret),false);
});
