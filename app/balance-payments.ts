import { z } from 'zod';
import { database } from './db';
import { isOrderId, mpEnabled, mpRequest, orderPayment, validCheckoutUrl } from './mercadopago';
import { scheduleEmailDelivery } from './transactional-email';
import { hasBalanceAccess } from './balance-access';

const uuid = (value: string) => z.uuidv4().safeParse(value).success;

export async function readBalancePayment(token: string) {
  if (!uuid(token)) return null;
  const { rows: [row] } = await database().query<{
    order_number: string; amount: number; status: string; attempt_status: string | null; mp_order_id: string | null;
  }>(`SELECT o.order_number,i.amount,i.status,a.status AS attempt_status,a.mp_order_id
    FROM public.order_payment_intents i JOIN public.orders o ON o.id=i.order_id
    LEFT JOIN LATERAL (SELECT status,mp_order_id FROM public.order_payment_attempts
      WHERE intent_id=i.id ORDER BY created_at DESC,id DESC LIMIT 1) a ON true
    WHERE i.token=$1 AND i.purpose='balance'`, [token]);
  return row ?? null;
}

export async function refreshOrderBalance(orderId: string) {
  if (!mpEnabled() || !uuid(orderId)) return;
  const { rows: [attempt] } = await database().query(`SELECT a.mp_order_id FROM public.order_payment_attempts a
    JOIN public.order_payment_intents i ON i.id=a.intent_id
    WHERE i.order_id=$1 AND a.mp_order_id IS NOT NULL AND a.status IN ('created','pending')
    ORDER BY a.created_at DESC LIMIT 1`, [orderId]);
  if (attempt) {
    try { await reconcileBalancePayment(attempt.mp_order_id); }
    catch { console.warn('No se pudo consultar el saldo en Mercado Pago.'); }
  }
}

// A durable attempt is committed before contacting Mercado Pago. Retrying a
// network failure uses the same provider idempotency key.
export async function startBalancePayment(token: string, session?: string) {
  if (!mpEnabled() || !(await hasBalanceAccess(token, session))) return null;
  const db = await database().connect();
  let attempt: { id: string; checkout_url: string | null; status: string } | undefined;
  let info: { folio: string; email: string | null; amount: number } | undefined;
  try {
    await db.query('BEGIN');
    const { rows: [ref] } = await db.query(`SELECT order_id FROM public.order_payment_intents
      WHERE token=$1 AND purpose='balance'`, [token]);
    if (!ref) { await db.query('ROLLBACK'); return null; }
    const { rows: [order] } = await db.query(`SELECT order_number,customer_email,production_stage,
      item_clp+shipping_clp+adjustment_clp-coalesce(deposit_clp,0)-balance_received AS due
      FROM public.orders WHERE id=$1 FOR UPDATE`, [ref.order_id]);
    const { rows: [intent] } = await db.query(`SELECT id,amount,status FROM public.order_payment_intents
      WHERE token=$1 FOR UPDATE`, [token]);
    if (!order || order.production_stage !== 'ready' || !intent || intent.status !== 'open' ||
        order.due !== intent.amount || intent.amount <= 0) {
      await db.query('ROLLBACK'); return null;
    }
    const { rows: [active] } = await db.query(`SELECT id,checkout_url,status FROM public.order_payment_attempts
      WHERE intent_id=$1 AND status IN ('creating','created','pending','review') FOR UPDATE`, [intent.id]);
    if (active && !['creating','created'].includes(active.status)) { await db.query('ROLLBACK'); return null; }
    attempt = active ?? (await db.query(`INSERT INTO public.order_payment_attempts(intent_id)
      VALUES($1) RETURNING id,checkout_url,status`, [intent.id])).rows[0];
    info = { folio: order.order_number, email: order.customer_email, amount: intent.amount };
    await db.query('COMMIT');
  } catch (e) {
    await db.query('ROLLBACK'); throw e;
  } finally { db.release(); }
  if (!attempt || !info) return null;
  if (attempt.checkout_url) {
    const id = new URL(attempt.checkout_url).searchParams.get('order_id') ?? '';
    return validCheckoutUrl(attempt.checkout_url, id) ? attempt.checkout_url : null;
  }
  const base = new URL(process.env.MP_BASE_URL!).origin;
  const returnUrl = base + '/pagar-saldo/' + token;
  const amount = String(info.amount);
  const result = await mpRequest('/v1/orders', {
    type: 'online', processing_mode: 'manual', capture_mode: 'automatic',
    total_amount: amount, external_reference: attempt.id,
    ...(info.email ? { payer: { email: info.email } } : {}),
    items: [{ title: 'Saldo lámpara FF-' + info.folio, quantity: 1, unit_price: amount }],
    config: { online: { success_url: returnUrl, pending_url: returnUrl, failure_url: returnUrl } }
  }, attempt.id);
  if (!validCheckoutUrl(result.checkout_url, result.id) ||
      (result.live_mode != null && result.live_mode !== (process.env.VERCEL_ENV === 'production')))
    throw new Error('Destino de pago inválido');
  const saved = await database().query(`UPDATE public.order_payment_attempts
    SET mp_order_id=$2,checkout_url=$3,status='created'
    WHERE id=$1 AND status IN ('creating','created') RETURNING id`, [attempt.id, result.id, result.checkout_url]);
  if (!saved.rowCount) return null;
  return result.checkout_url as string;
}

// Return null when the provider operation belongs to the initial deposit flow.
export async function reconcileBalancePayment(id: string): Promise<number | null> {
  if (!mpEnabled() || (!isOrderId(id) && !/^\d{1,24}$/.test(id))) return null;
  const isOrder = isOrderId(id);
  const raw = await mpRequest((isOrder ? '/v1/orders/' : '/v1/payments/') + id);
  const ref = raw.external_reference;
  if (typeof ref !== 'string' || !uuid(ref)) return null;
  const { rows: [match] } = await database().query(`SELECT a.id,a.mp_order_id FROM public.order_payment_attempts a
    WHERE a.id=$1`, [ref]);
  if (!match) return null;
  if (!isOrder) {
    // The order is the authority for this Checkout Pro flow.
    return match.mp_order_id ? reconcileBalancePayment(match.mp_order_id) : 503;
  }
  const payment = orderPayment(raw, id);
  if (!payment || payment.external_reference !== ref) return 422;
  const client = await database().connect();
  let applied = false;
  try {
    await client.query('BEGIN');
    const { rows: [link] } = await client.query(`SELECT i.order_id,i.id AS intent_id FROM public.order_payment_attempts a
      JOIN public.order_payment_intents i ON i.id=a.intent_id WHERE a.id=$1`, [ref]);
    if (!link) { await client.query('ROLLBACK'); return 422; }
    const { rows: [order] } = await client.query(`SELECT production_stage,deposit_clp,balance_received,
      item_clp+shipping_clp+adjustment_clp-coalesce(deposit_clp,0)-balance_received AS due
      FROM public.orders WHERE id=$1 FOR UPDATE`, [link.order_id]);
    const { rows: [intent] } = await client.query(`SELECT amount,status,paid_at FROM public.order_payment_intents
      WHERE id=$1 FOR UPDATE`, [link.intent_id]);
    const { rows: [attempt] } = await client.query(`SELECT mp_order_id,status FROM public.order_payment_attempts
      WHERE id=$1 FOR UPDATE`, [ref]);
    if (!order || !intent || !attempt || payment.transaction_amount !== intent.amount ||
        (attempt.mp_order_id && attempt.mp_order_id !== id)) {
      await client.query('ROLLBACK'); return 422;
    }
    await client.query('UPDATE public.order_payment_attempts SET mp_order_id=$2 WHERE id=$1', [ref, id]);
    if (payment.status === 'approved' && payment.date_approved) {
      const { rowCount: otherActive } = await client.query(`SELECT 1 FROM public.order_payment_attempts
        WHERE intent_id=$1 AND id<>$2 AND status IN ('creating','created','pending','review')`, [link.intent_id, ref]);
      if ((intent.paid_at && attempt.status !== 'approved') || otherActive) {
        await client.query("UPDATE public.order_payment_intents SET status='review' WHERE id=$1", [link.intent_id]);
        await client.query("UPDATE public.order_payment_attempts SET status='approved' WHERE id=$1", [ref]);
      } else if (!intent.paid_at && !['void','review'].includes(intent.status) && order.production_stage === 'ready' && order.due === intent.amount) {
        await client.query(`UPDATE public.order_payment_intents SET status='paid',paid_at=$2 WHERE id=$1`,
          [link.intent_id, payment.date_approved]);
        await client.query("UPDATE public.order_payment_attempts SET status='approved' WHERE id=$1", [ref]);
        await client.query(`UPDATE public.orders SET balance_received=balance_received+$2,revision=revision+1,
          history=history||jsonb_build_array(jsonb_build_object('event','Saldo recibido por Mercado Pago','at',$3::timestamptz))
          WHERE id=$1`, [link.order_id, intent.amount, payment.date_approved]);
        applied = true;
      } else if (!intent.paid_at) {
        await client.query("UPDATE public.order_payment_intents SET status='review' WHERE id=$1", [link.intent_id]);
        await client.query("UPDATE public.order_payment_attempts SET status='review' WHERE id=$1", [ref]);
      }
    } else if (['order_refunded','order_partially_refunded','order_charged_back','order_in_mediation'].includes(payment.status)) {
      await client.query(`INSERT INTO public.order_payment_alerts(attempt_id,status) VALUES($1,$2)
        ON CONFLICT(attempt_id) DO UPDATE SET status=excluded.status,reviewed_at=NULL
        WHERE order_payment_alerts.status<>excluded.status`, [ref, payment.status]);
      const { rows: [other] } = await client.query(`SELECT id FROM public.order_payment_intents
        WHERE order_id=$1 AND purpose='balance' AND id<>$2 AND status IN ('open','pending','review')`,
        [link.order_id, link.intent_id]);
      await client.query("UPDATE public.order_payment_intents SET status='review' WHERE id=$1", [other?.id ?? link.intent_id]);
      const { rowCount: competing } = await client.query(`SELECT 1 FROM public.order_payment_attempts
        WHERE intent_id=$1 AND id<>$2 AND status IN ('creating','created','pending','review')`, [link.intent_id, ref]);
      if (!competing) await client.query("UPDATE public.order_payment_attempts SET status='review' WHERE id=$1", [ref]);
    } else if (!intent.paid_at && !['paid','void','review'].includes(intent.status)) {
      if (attempt.status === 'rejected') { await client.query('COMMIT'); return 200; }
      const rejected = ['order_rejected','order_failed','order_expired','order_canceled','order_cancelled'].includes(payment.status);
      const created = payment.status === 'order_created' && attempt.status !== 'pending';
      await client.query('UPDATE public.order_payment_attempts SET status=$2 WHERE id=$1',
        [ref, rejected ? 'rejected' : created ? 'created' : 'pending']);
      await client.query('UPDATE public.order_payment_intents SET status=$2 WHERE id=$1',
        [link.intent_id, rejected || created ? 'open' : 'pending']);
    }
    await client.query('COMMIT');
  } catch {
    await client.query('ROLLBACK'); return 503;
  } finally { client.release(); }
  if (applied) scheduleEmailDelivery();
  return 200;
}
