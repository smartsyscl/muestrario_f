import { paymentStageSql } from './payment-stage';
import { z } from 'zod';
import { database } from './db';
import { mpEnabled, mpMode, isOrderId, validCheckoutUrl, mpRequest, orderPayment } from './mercadopago';
import { scheduleEmailDelivery } from './transactional-email';

export async function reconcilePayment(id: string, expectedCheckout?: string, origin: 'webhook' | 'consulta' = 'consulta') {
  if (!mpEnabled() || (!isOrderId(id) && !/^\d{1,24}$/.test(id))) return 422;
  const isOrder = isOrderId(id);
  const payment = isOrder
    ? orderPayment(await mpRequest('/v1/orders/' + id), id)
    : await mpRequest('/v1/payments/' + id);
  if (!payment) return 422;
  if (expectedCheckout && payment.external_reference !== expectedCheckout) return 422;
  if (String(payment.id)!==id || payment.live_mode!==(mpMode() === 'production') || String(payment.collector_id)!==process.env.MP_COLLECTOR_ID?.trim() ||
      payment.currency_id!=='CLP' || !z.uuidv4().safeParse(payment.external_reference).success) return 422;
  console.info('MP verificación', { source: isOrder ? 'orders' : 'payments', status: payment.status });
  const client = await database().connect();
  try {
    await client.query('BEGIN');
    const {rows:[checkout]} = await client.query('SELECT * FROM public.deposit_checkouts WHERE id=$1 FOR UPDATE',[payment.external_reference]);
    if (!checkout || checkout.amount !== payment.transaction_amount ||
        (isOrder && new URL(checkout.checkout_url).searchParams.get('order_id') !== id)) {
      await client.query('ROLLBACK'); return 422;
    }
    await client.query(`INSERT INTO public.mp_payments(payment_id,checkout_id,status,approved_at) VALUES($1,$2,$3,$4)
      ON CONFLICT(payment_id) DO UPDATE SET status=excluded.status,approved_at=coalesce(mp_payments.approved_at,excluded.approved_at) WHERE NOT mp_payments.applied`,[id,checkout.id,payment.status,payment.date_approved]);
    if (['refunded','partially_refunded','charged_back','in_mediation',
      'order_refunded','order_partially_refunded','order_charged_back','order_in_mediation'].includes(payment.status)) {
      await client.query(`INSERT INTO public.payment_alerts(payment_id,checkout_id,status)
        SELECT payment_id,checkout_id,$3 FROM public.mp_payments
        WHERE payment_id=$1 AND checkout_id=$2 AND applied
        ON CONFLICT DO NOTHING`, [id, checkout.id, payment.status]);
    }
    let applied = false;
    if (payment.status==='approved' && payment.date_approved) {
      const updated=await client.query(`UPDATE public.orders SET production_stage='queued',deposit_clp=$2,
        deposited_on=($3::timestamptz AT TIME ZONE 'America/Santiago')::date,
        delivery_date=($3::timestamptz AT TIME ZONE 'America/Santiago')::date+14,
        color_deadline=($3::timestamptz AT TIME ZONE 'America/Santiago')::date+7,
        revision=revision+1,history=history||jsonb_build_array(jsonb_build_object('event','Abono recibido por Mercado Pago','at',$3::timestamptz,'source',$4::text))
        WHERE id=$1 AND status='quote_ready' AND production_stage IS NULL AND deposit_on_item AND (item_clp+1)/2=$2`,[checkout.order_id,checkout.amount,payment.date_approved,origin]);
      applied = updated.rowCount === 1;
      if (applied) await client.query('UPDATE public.mp_payments SET applied=true WHERE payment_id=$1',[id]);
    }
    await client.query('COMMIT');
    if (applied) scheduleEmailDelivery();
    if (origin === 'webhook' || applied) {
      console.info('MP resultado de abono', { origin, id, status: payment.status, applied });
    }
    return 200;
  } catch (error) {
    console.error("MP conciliación SQL", error instanceof Error && "code" in error ? error.code : "unknown");
    await client.query('ROLLBACK'); return 503;
  } finally {client.release();}
}

export async function refreshDeposit(reference: string, operation?: string) {
  if (!mpEnabled() || !z.uuidv4().safeParse(reference).success) return null;
  const read = async () => {
    const { rows } = await database().query(`
      SELECT ${paymentStageSql} AS state, c.id, c.checkout_url, c.amount,
        (SELECT status FROM public.mp_payments WHERE payment_id=substring(c.checkout_url from 'order_id=(ORD[A-Z0-9]+)') AND checkout_id=c.id) AS order_status,
        EXISTS (SELECT 1 FROM public.mp_payments WHERE checkout_id=c.id AND status='rejected') AS rejected_payment,
        EXISTS (SELECT 1 FROM public.mp_payments WHERE checkout_id=c.id AND payment_id ~ '^[0-9]+$' AND status NOT IN ('rejected','cancelled')) AS blocked,
         orders.order_number, orders.deposit_clp, orders.production_stage,
        EXISTS (SELECT 1 FROM public.mp_payments p WHERE p.checkout_id=c.id AND p.applied) AS applied
      FROM public.deposit_checkouts c JOIN public.orders ON orders.id=c.order_id
      WHERE c.id=$1 OR c.order_id=$1`, [reference]);
    return rows[0];
  };
  try {
    const checkout = await read();
    if (!checkout?.checkout_url || checkout.production_stage) return checkout;
    const id = new URL(checkout.checkout_url).searchParams.get('order_id');
    if (!id || !validCheckoutUrl(checkout.checkout_url, id)) return checkout;
    let verified = false;
    try {
      const status = await reconcilePayment(id, checkout.id);
      verified = status === 200;
      if (status !== 200) console.warn('MP verificación de orden', { status });
    } catch {
      console.warn('MP orden indisponible');
    }
    const updated = await read();
    if (updated?.production_stage) return updated;

    // Checkout Pro también puede exponer la acreditación como pago individual.
    const search = await mpRequest('/v1/payments/search?sort=date_created&criteria=desc&external_reference=' + checkout.id)
      .catch(() => null);
    const matches = search?.results?.filter((item: { external_reference: string }) =>
      item.external_reference === checkout.id);
    const approved = matches?.find((item: {status: string}) => item.status === 'approved');
    const candidate = approved ?? matches?.[0];
    const paymentId = String(candidate?.id ?? operation ?? '');
    let checkedPayment = false;
    if (/^\d{1,24}$/.test(paymentId)) {
      const code = await reconcilePayment(paymentId, checkout.id).catch(() => {
        console.warn('MP consulta de operación indisponible');
      });
      checkedPayment = code === 200;
    }
    const current = await read();
    if (!current || current.production_stage || current.applied) return current;
    const active = matches?.some((item: {status: string}) =>
      !['rejected', 'cancelled'].includes(item.status));
    const rejected = current.order_status === 'order_rejected' ||
      (current.rejected_payment && ['order_created', 'order_action_required'].includes(current.order_status));
    const canRetry = current.state === 'rejected' && verified && rejected && !current.blocked && !active &&
      (current.order_status === 'order_rejected' || checkedPayment);
    console.info('MP estado de retorno', {
      folio: current.order_number, order: current.order_status, verified,
      payment: candidate?.status, blocked: current.blocked, rejected, canRetry
    });
    return { ...current, rejected: current.state === 'rejected' && rejected && !current.blocked && !active, canRetry };
  } catch {
    console.warn('MP verificación de abono pendiente');
    return null;
  }
}
