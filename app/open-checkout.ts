import { paymentStageSql } from './payment-stage';
import { z } from 'zod';
import { database } from './db';
import { mpEnabled, mpRequest } from './mercadopago';

export async function openCheckout(req: Request, admin: boolean) {
  if (!mpEnabled()) return new Response('El pago de prueba está deshabilitado en este despliegue (MP-CONFIG).',{status:503});
  if (req.headers.get('sec-fetch-site') === 'cross-site') return new Response('Abre el pago desde el pedido (MP-ORIGEN).',{status:403});
  const form = await req.formData();
  const id = z.uuidv4().safeParse(form.get('order'));
  if (!id.success) return new Response(null,{status:400});
  const key = z.uuidv4().safeParse(form.get('key'));
  if (!admin && !key.success) return new Response('Falta la autorización de este pedido (MP-INTENTO).',{status:403});
  const client = await database().connect();
  let step = 'BD';
  try {
    await client.query('BEGIN');
    const {rows:[order]} = await client.query(`SELECT order_number, customer_email, (item_clp+1)/2 AS amount FROM public.orders
      WHERE id=$1 AND ($2 OR idempotency_key=$3) AND deposit_on_item AND status='quote_ready' AND production_stage IS NULL FOR UPDATE`,[id.data,admin,key.data ?? null]);
    if (!order) { await client.query('ROLLBACK'); return new Response('Este pedido no tiene un abono disponible.',{status:409}); }
    const {rows:[checkout]} = await client.query(`INSERT INTO public.deposit_checkouts(id,order_id,amount) VALUES($1,$2,$3)
      ON CONFLICT(order_id) DO UPDATE SET order_id=excluded.order_id RETURNING *`,[id.data,id.data,order.amount]);
    let url = checkout.checkout_url;
    if (url) {
      const { rows: [current] } = await client.query(
        `SELECT ${paymentStageSql} AS state FROM public.orders WHERE id=$1`, [id.data]
      );
      if (current.state === 'review') {
        await client.query('ROLLBACK');
        return Response.redirect(new URL('/pago?checkout=' + checkout.id, process.env.MP_BASE_URL!), 303);
      }
    }
    if (!url) {
      step = 'URL';
      const base = new URL(process.env.MP_BASE_URL!).origin;
      step = 'ORDEN';
      const amount = String(checkout.amount);
      const returnUrl = base + '/pago?checkout=' + checkout.id;
      const result = await mpRequest('/v1/orders', {
        type: 'online', processing_mode: 'manual', capture_mode: 'automatic',
        total_amount: amount, external_reference: checkout.id,
        ...(order.customer_email ? { payer: { email: order.customer_email } } : {}),
        items: [{ title: 'Abono lámpara FF-' + order.order_number, quantity: 1, unit_price: amount }],
        config: { online: { success_url: returnUrl, pending_url: returnUrl, failure_url: returnUrl } }
      }, checkout.id);
      step = 'DESTINO';
      const destination = new URL(result.checkout_url);
      if (!/^ORDTST[A-Z0-9]+$/.test(result.id) || result.live_mode === true ||
          !/^https:\/\/(www|sandbox)\.mercadopago\.(cl|com)$/.test(destination.origin) ||
          destination.searchParams.get('order_id') !== result.id) throw new Error('Destino de prueba inválido');
      url=destination.href;
      step = 'BD';
      await client.query('UPDATE public.deposit_checkouts SET checkout_url=$2 WHERE id=$1',[checkout.id,url]);
    }
    await client.query('COMMIT');
    return Response.redirect(url,303);
  } catch (error) {
    if (step === 'BD' && error instanceof Error && 'code' in error && error.code === '42P01') step = 'TABLAS';
    console.error('No se pudo preparar el abono', {step});
    await client.query('ROLLBACK');
    return new Response('El pago no se inició. Conserva tu folio y comunica al taller el código MP-' + step + '.',{status:503});
  } finally {client.release();}
}
