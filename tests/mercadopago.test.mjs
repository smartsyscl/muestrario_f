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

test('Orders firma en minúsculas y solo acredita el total del vendedor de prueba', async () => {
  const { orderPayment } = await import('../app/mercadopago.ts');
  const id = 'ORDTST123ABC';
  const hash = createHmac('sha256', 'secret').update('id:ordtst123abc;request-id:req;ts:123;').digest('hex');
  assert.ok(validNotification(id, 'req', 'ts=123,v1=' + hash, 'secret'));
  const order = {
    id, user_id: '123', currency: 'CLP', total_amount: '17495', total_paid_amount: '17495',
    status: 'processed', status_detail: 'accredited', last_updated_date: '2026-12-10T10:00:00Z'
  };
  process.env.MP_COLLECTOR_ID = '123';
  assert.equal(orderPayment(order, id).status, 'approved');
  const alternate = { ...order, currency: undefined, currency_id: 'CLP', user_id: undefined,
    collector_id: 123, last_updated_date: undefined, date_approved: order.last_updated_date };
  assert.equal(orderPayment(alternate, id).status, 'approved');
  for (const change of [{user_id: '456'}, {currency: 'USD'}, {collector_id: null},
      {currency_id: null}, {date_approved: undefined}, {live_mode: true}]) {
    assert.equal(orderPayment({...alternate, ...change}, id), null);
  }
  const nested = { ...order, total_paid_amount: undefined, status_detail: undefined,
    transactions: { payments: [{ status: 'processed', status_detail: 'accredited', paid_amount: '17495' }] } };
  assert.equal(orderPayment(nested, id).status, 'approved');
  assert.notEqual(orderPayment({ ...nested, total_paid_amount: '1' }, id).status, 'approved');
  assert.notEqual(orderPayment({ ...nested, status: 'refunded' }, id).status, 'approved');
  for (const change of [{user_id:'456'}, {currency:'USD'}, {live_mode:true}, {status:'pending'}, {total_paid_amount:'1'}]) {
    assert.notEqual(orderPayment({...order, ...change}, id)?.status, 'approved');
  }
});

test('un intento en revisión prevalece sobre un rechazo anterior', async () => {
  process.env.MP_COLLECTOR_ID = '123';
  const { orderPayment } = await import('../app/mercadopago.ts');
  const order = {
    id: 'ORDTSTABC', user_id: process.env.MP_COLLECTOR_ID, currency: 'CLP',
    total_amount: '33495', status: 'action_required', status_detail: 'waiting_retry',
    transactions: { payments: [{ status: 'failed', status_detail: 'rejected_by_issuer' }] }
  };
  assert.equal(orderPayment(order, order.id).status, 'order_rejected');
  order.transactions.payments.push({ status: 'pending' });
  assert.equal(orderPayment(order, order.id).status, 'order_pending');
  order.transactions.payments = [];
  order.status = 'created';
  assert.equal(orderPayment(order, order.id).status, 'order_created');
});
