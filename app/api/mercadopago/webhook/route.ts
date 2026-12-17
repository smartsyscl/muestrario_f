import { z } from 'zod';
import { database } from '../../../db';
import { mpEnabled, mpRequest, orderPayment, validNotification } from '../../../mercadopago';

export async function POST(req: Request) {
  if (!mpEnabled()) return new Response(null,{status:503});
  const id = new URL(req.url).searchParams.get('data.id')?.toUpperCase() ?? '';
  if (!validNotification(id,req.headers.get('x-request-id') ?? '',req.headers.get('x-signature') ?? '',process.env.MP_WEBHOOK_SECRET!)) return new Response(null,{status:401});
  const isOrder = id.startsWith('ORDTST');
  const payment = isOrder
    ? orderPayment(await mpRequest('/v1/orders/' + id), id)
    : await mpRequest('/v1/payments/' + id);
  if (!payment) return new Response(null, {status: 422});
  if (String(payment.id)!==id || payment.live_mode!==false || String(payment.collector_id)!==process.env.MP_COLLECTOR_ID ||
      payment.currency_id!=='CLP' || !z.uuidv4().safeParse(payment.external_reference).success) return new Response(null,{status:422});
  const client = await database().connect();
  try {
    await client.query('BEGIN');
    const {rows:[checkout]} = await client.query('SELECT * FROM public.deposit_checkouts WHERE id=$1 FOR UPDATE',[payment.external_reference]);
    if (!checkout || checkout.amount !== payment.transaction_amount ||
        (isOrder && new URL(checkout.checkout_url).searchParams.get('order_id') !== id)) {
      await client.query('ROLLBACK'); return new Response(null,{status:422});
    }
    await client.query(`INSERT INTO public.mp_payments(payment_id,checkout_id,status,approved_at) VALUES($1,$2,$3,$4)
      ON CONFLICT(payment_id) DO UPDATE SET status=excluded.status,approved_at=coalesce(excluded.approved_at,mp_payments.approved_at)`,[id,checkout.id,payment.status,payment.date_approved]);
    if (payment.status==='approved' && payment.date_approved) {
      const updated=await client.query(`UPDATE public.orders SET production_stage='making',deposit_clp=$2,
        deposited_on=($3::timestamptz AT TIME ZONE 'America/Santiago')::date,
        delivery_date=($3::timestamptz AT TIME ZONE 'America/Santiago')::date+14,
        color_deadline=($3::timestamptz AT TIME ZONE 'America/Santiago')::date+7,
        revision=revision+1,history=history||jsonb_build_array(jsonb_build_object('event','Abono recibido por Mercado Pago','at',$3::timestamptz))
        WHERE id=$1 AND status='quote_ready' AND production_stage IS NULL AND deposit_on_item AND (item_clp+1)/2=$2`,[checkout.order_id,checkout.amount,payment.date_approved]);
      if(updated.rowCount) await client.query('UPDATE public.mp_payments SET applied=true WHERE payment_id=$1',[id]);
    }
    await client.query('COMMIT');
    return new Response(null,{status:200});
  } catch {
    await client.query('ROLLBACK'); return new Response(null,{status:503});
  } finally {client.release();}
}
