// Production takes precedence once the deposit is applied. An open checkout
// alone does not establish whether the buyer abandoned it.
export const paymentStageSql = `coalesce(orders.production_stage,
  CASE WHEN orders.status='quote_ready' THEN (
    SELECT CASE
      WHEN bool_or(p.status NOT IN ('order_created','order_rejected','order_action_required',
        'order_cancelled','order_expired','rejected','cancelled','expired')) THEN 'review'
      WHEN bool_or(p.status IN ('order_rejected','rejected')) THEN 'rejected'
      ELSE 'quote_ready' END
    FROM public.deposit_checkouts c JOIN public.mp_payments p ON p.checkout_id=c.id
    WHERE c.order_id=orders.id
  ) END, orders.status)`;
