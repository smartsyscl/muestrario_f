import { randomUUID } from 'node:crypto';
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
    const {rows:[order]} = await client.query(`SELECT order_number, (item_clp+1)/2 AS amount FROM public.orders
      WHERE id=$1 AND ($2 OR idempotency_key=$3) AND deposit_on_item AND status='quote_ready' AND production_stage IS NULL FOR UPDATE`,[id.data,admin,key.data ?? null]);
    if (!order) { await client.query('ROLLBACK'); return new Response('Este pedido no tiene un abono disponible.',{status:409}); }
    const {rows:[checkout]} = await client.query(`INSERT INTO public.deposit_checkouts(id,order_id,amount) VALUES($1,$2,$3)
      ON CONFLICT(order_id) DO UPDATE SET order_id=excluded.order_id RETURNING *`,[randomUUID(),id.data,order.amount]);
    let url = checkout.checkout_url;
    if (!url) {
      step = 'URL';
      const base = new URL(process.env.MP_BASE_URL!).origin;
      step = 'PREFERENCIA';
      const result = await mpRequest('/checkout/preferences',{
        items:[{id:checkout.id,title:'Abono lámpara FF-'+order.order_number,quantity:1,currency_id:'CLP',unit_price:checkout.amount}],
        external_reference:checkout.id, notification_url:base+'/api/mercadopago/webhook',
        back_urls:{success:base+'/pago',pending:base+'/pago',failure:base+'/pago'}
      });
      step = 'DESTINO';
      const destination = new URL(result.sandbox_init_point);
      if (!(destination.origin === 'https://sandbox.mercadopago.cl' || (destination.origin === 'https://sandbox.mercadopago.com' && destination.pathname.startsWith('/mlc/')))) throw new Error('Destino de prueba inválido');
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
