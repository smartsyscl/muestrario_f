'use server';

import { paymentStageSql } from '../../payment-stage';
import { reconcilePayment, refreshDeposit } from '../../reconcile-payment';
import { mpEnabled, isOrderId } from '../../mercadopago';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import catalog from '../../colores.json';
import { todaySql, labels } from './workshop';
import { database } from '../../db';
import { deliverEmails, scheduleEmailDelivery } from '../../transactional-email';
import { authorizedAdmin, endAdminSession, startAdminSession, verifyAdminCode } from '../auth';

const money = z
  .string()
  .regex(/^[0-9]{1,9}$/)
  .transform(Number);

export async function confirmOrder(form: FormData) {
  if (!(await authorizedAdmin())) redirect('/gestion/pedidos');
  const id = z.uuidv4().safeParse(form.get('id'));
  if (!id.success) redirect('/gestion/pedidos');
  const path = `/gestion/pedidos?folio=${id.data}`;
  const item = money
    .pipe(z.number().int().min(1).max(100000000))
    .safeParse(form.get('item'));
  const shipping = money
    .pipe(z.number().int().min(0).max(100000000))
    .safeParse(form.get('shipping'));
  if (!item.success || !shipping.success) redirect(`${path}&resultado=importe`);

  let updated = false;
  try {
    const result = await database().query(
      `UPDATE public.orders
       SET status = 'quote_ready', item_clp = $2, shipping_clp = $3, quote_confirmed_at = now()
       WHERE id = $1 AND status = 'quote_requested'`,
      [id.data, item.data, shipping.data]
    );
    updated = result.rowCount === 1;
    if (updated) scheduleEmailDelivery();
  } catch {
    console.error('No se pudo confirmar el total del pedido.');
    redirect(`${path}&resultado=error`);
  }
  redirect(`${path}&resultado=${updated ? 'guardado' : 'estado'}`);
}

export async function login(form: FormData) {
  const valid = await startAdminSession(
    form.get('username'),
    form.get('password')
  );
  redirect('/gestion/pedidos?resultado=' + valid);
}

export async function verifyLogin(form: FormData) {
  const valid = await verifyAdminCode(form.get('code'));
  redirect(valid ? '/gestion/pedidos' : '/gestion/pedidos?resultado=codigo_invalido');
}

export async function logout() {
  await endAdminSession();
  redirect('/gestion/pedidos');
}

export async function retryEmailQueue() {
  if (!(await authorizedAdmin())) redirect('/gestion/pedidos');
  let result = 'error';
  try {
    const delivery = await deliverEmails(3);
    result = !delivery.configuration ? 'config' : delivery.failed ? delivery.reason : delivery.sent ? 'enviado' : 'espera';
  } catch {
    console.error('No se pudo procesar la cola de correos.');
  }
  redirect('/gestion/pedidos?correo=' + encodeURIComponent(result));
}

export async function reviewPaymentAlert(form: FormData) {
  if (!(await authorizedAdmin())) redirect('/gestion/pedidos');
  const payment = String(form.get('payment') ?? '');
  const status = String(form.get('status') ?? '');
  if (!/^(?:\d{1,24}|ORD[A-Z0-9]{1,60})$/.test(payment) || !/^(?:order_)?(?:refunded|partially_refunded|charged_back|in_mediation)$/.test(status))
    redirect('/gestion/pedidos');
  await database().query('UPDATE public.payment_alerts SET reviewed_at=now() WHERE payment_id=$1 AND status=$2 AND reviewed_at IS NULL', [payment, status]);
  redirect('/gestion/pedidos');
}

export async function updateWorkshop(form: FormData) {
  if (!(await authorizedAdmin())) redirect('/gestion/pedidos');
  const id = z.uuidv4().parse(form.get('id'));
  const path = `/gestion/pedidos?folio=${id}&resultado=`;
  const revision = z.coerce
    .number()
    .int()
    .nonnegative()
    .parse(form.get('revision'));
  const action = form.get('operation');
  const reason = String(form.get('reason') ?? '')
    .trim()
    .slice(0, 300);
  const date = String(form.get('date') ?? '');
  let assignment: string;
  let condition: string;
  let value: string | number | null = null;
  let event: string;
  let previous = 'NULL::text';
  switch (action) {
    case 'instagram':
      value = String(form.get('instagram') ?? '')
        .trim()
        .replace(/^@/, '')
        .toLowerCase();
      if (!/^[a-z0-9._]{1,30}$/.test(value)) redirect(path + 'datos');
      assignment = 'instagram=$3';
      condition = 'instagram IS DISTINCT FROM $3';
      previous = 'instagram';
      event = 'Instagram actualizado';
      break;
    case 'start':
      assignment = "production_stage='making', production_started_on=" + todaySql;
      condition = "production_stage='queued' AND deposit_clp > 0";
      event = 'Fabricación iniciada';
      break;
    case 'deposit':
      if (!z.iso.date().safeParse(date).success) redirect(path + 'datos');
      value = date;
      assignment =
        "production_stage='queued', deposited_on=$3::text::date, deposit_clp=(item_clp+CASE WHEN deposit_on_item THEN 0 ELSE shipping_clp END+1)/2, delivery_date=$3::text::date+14, color_deadline=$3::text::date+7";
      condition = `status='quote_ready' AND production_stage IS NULL AND $3::text::date <= ${todaySql}
        AND NOT EXISTS (SELECT 1 FROM public.deposit_checkouts c WHERE c.order_id=orders.id AND c.checkout_url IS NOT NULL)`;
      event = 'Abono del 50 % recibido';
      break;
    case 'schedule':
      if (!reason || !z.iso.date().safeParse(date).success)
        redirect(path + 'datos');
      value = date;
      assignment = `delivery_date=$3::text::date, color_deadline=CASE WHEN color_deadline < ${todaySql} AND $6::boolean=false THEN least(color_deadline,$3::text::date-7) ELSE $3::text::date-7 END`;
      condition = `production_stage IN ('queued','making','ready') AND $3::text::date >= GREATEST(deposited_on,${todaySql}) AND $3::text::date <> delivery_date`;
      previous = 'delivery_date::text';
      event = 'Entrega reprogramada';
      break;
    case 'cart-colors':
    case 'colors': {
      const codes = String(form.get('codes') ?? '')
        .trim()
        .split(/[\s,]+/);
      const tones = codes.map((code) =>
        catalog.colores.find((t) => t.codigo === code && t.disponible)
      );
      if (
        codes.length > 12 ||
        new Set(codes).size !== codes.length ||
        tones.some((t) => !t)
      )
        redirect(path + 'datos');
      if (action === 'cart-colors') {
        const index = String(form.get('index') ?? '');
        if (!/^[0-9]$/.test(index)) redirect(path + 'datos');
        value = JSON.stringify({ index, tones });
        assignment = `lamp_variant=jsonb_set(lamp_variant,ARRAY['items',($3::text::jsonb->>'index'),'tones'],
          $3::text::jsonb->'tones',false),
          tones=CASE WHEN $3::text::jsonb->>'index'='0' THEN $3::text::jsonb->'tones' ELSE tones END,
          pattern=CASE WHEN $3::text::jsonb->>'index'='0' THEN
            CASE WHEN jsonb_array_length($3::text::jsonb->'tones')=1 THEN 'solid' ELSE 'vertical-stripes' END ELSE pattern END`;
        condition = `jsonb_typeof(lamp_variant->'items')='array'
          AND jsonb_array_length(lamp_variant->'items') > ($3::text::jsonb->>'index')::int
          AND production_stage IS DISTINCT FROM 'delivered' AND (color_deadline IS NULL OR color_deadline >= ${todaySql})`;
        previous = 'lamp_variant::text';
        event = 'Cambio de colores sin costo';
        break;
      }
      value = JSON.stringify(tones);
      assignment =
        "tones=$3::text::jsonb, pattern=CASE WHEN jsonb_array_length($3::text::jsonb)=1 THEN 'solid' ELSE 'vertical-stripes' END";
      condition = `lamp_variant->'items' IS NULL AND production_stage IS DISTINCT FROM 'delivered' AND (color_deadline IS NULL OR color_deadline >= ${todaySql})`;
      previous = 'tones::text';
      event = 'Cambio de colores sin costo';
      break;
    }
    case 'adjust':
      value = Number(form.get('amount'));
      if (
        !reason ||
        !Number.isInteger(value) ||
        !value ||
        Math.abs(value) > 100000000
      )
        redirect(path + 'datos');
      assignment = 'adjustment_clp=adjustment_clp+$3::text::integer';
      condition =
        `production_stage IN ('queued','making','ready') AND item_clp+shipping_clp+adjustment_clp+$3::text::integer BETWEEN deposit_clp+balance_received AND 200000000
        AND NOT EXISTS (SELECT 1 FROM public.order_payment_intents i JOIN public.order_payment_attempts a ON a.intent_id=i.id
          WHERE i.order_id=orders.id AND a.status IN ('creating','created','pending','review'))`;
      event = 'Ajuste al saldo';
      break;
    case 'balance':
      assignment =
        'balance_received=item_clp+shipping_clp+adjustment_clp-deposit_clp';
      condition =
        `deposit_clp IS NOT NULL AND item_clp+shipping_clp+adjustment_clp>deposit_clp+balance_received
        AND NOT EXISTS (SELECT 1 FROM public.order_payment_intents i JOIN public.order_payment_attempts a ON a.intent_id=i.id
          WHERE i.order_id=orders.id AND a.status IN ('creating','created','pending','review'))`;
      event = 'Saldo recibido';
      break;
    case 'ready':
    case 'delivered':
      value = action;
      assignment = 'production_stage=$3';
      condition =
        action === 'ready'
          ? "production_stage='making'"
          : `production_stage='ready' AND item_clp+shipping_clp+adjustment_clp<=coalesce(deposit_clp,0)+balance_received
             AND NOT EXISTS (SELECT 1 FROM public.order_payment_intents i WHERE i.order_id=orders.id AND i.status IN ('pending','review'))`;
      event = labels[action];
      break;
    default:
      redirect(path + 'datos');
  }
  let changed = false;
  try {
    const result = await database().query(
      `UPDATE public.orders SET ${assignment}, revision=revision+1,
       history=history || jsonb_build_array(jsonb_build_object('event',$4::text,'at',now(),'value',$3::text,'previous',${previous},'reason',$5::text))
       WHERE id=$1 AND revision=$2 AND (${condition}) `,
      [
        id,
        revision,
        value,
        event,
        reason,
        ...(action === 'schedule' ? [form.get('reopen') === 'on'] : [])
      ]
    );
    changed = result.rowCount === 1;
    if (changed) scheduleEmailDelivery();
  } catch {
    redirect(path + 'error');
  }
  redirect(path + (changed ? 'actualizado' : 'conflicto'));
}

export async function sendBalanceLink(form: FormData) {
  if (!(await authorizedAdmin())) redirect('/gestion/pedidos');
  const id = z.uuidv4().safeParse(form.get('id'));
  if (!id.success) redirect('/gestion/pedidos');
  const path = '/gestion/pedidos?folio=' + id.data + '&resultado=';
  if (!mpEnabled()) redirect(path + 'conflicto');
  let sent = false;
  try {
    const result = await database().query(`WITH link AS MATERIALIZED (
      SELECT public.issue_balance_intent($1::uuid) AS token
    ) INSERT INTO public.transactional_emails(order_id,event_key,recipient,template,data)
      SELECT o.id,o.id::text || ':balance-link-' || gen_random_uuid()::text,o.customer_email,'ready',
        jsonb_build_object('folio',o.order_number,'delivery',o.delivery_date,'payment_token',link.token,
          'item',o.item_clp,'shipping',o.shipping_clp,'deposit',o.deposit_clp,
          'balance',o.item_clp+o.shipping_clp+o.adjustment_clp-coalesce(o.deposit_clp,0)-o.balance_received)
      FROM public.orders o CROSS JOIN link WHERE o.id=$1 AND link.token IS NOT NULL
        AND o.customer_email IS NOT NULL AND btrim(o.customer_email) <> ''
      RETURNING id`, [id.data]);
    sent = result.rowCount === 1;
    if (sent) scheduleEmailDelivery();
  } catch { console.error('No se pudo preparar el enlace de saldo.'); }
  redirect(path + (sent ? 'actualizado' : 'conflicto'));
}

export async function completeContact(form: FormData) {
  if (!(await authorizedAdmin())) redirect('/gestion/pedidos');
  const id = z.uuidv4().safeParse(form.get('id'));
  if (!id.success) redirect('/gestion/pedidos');
  const path = '/gestion/pedidos?folio=' + id.data;
  const email = z.email().max(254).optional().safeParse(form.get('email') || undefined);
  const phone = z.string().regex(/^\+569\d{8}$/).optional().safeParse(form.get('phone') || undefined);
  if (!email.success || !phone.success || !(email.data || phone.data)) redirect(path+'&resultado=datos');
  try {
    await database().query(`UPDATE public.orders SET customer_email=coalesce(customer_email,$2),
      customer_phone=coalesce(customer_phone,$3), revision=revision+1
      WHERE id=$1 AND ((customer_email IS NULL AND $2::text IS NOT NULL) OR
      (customer_phone IS NULL AND $3::text IS NOT NULL))`,[id.data,email.data,phone.data]);
  } catch { redirect(path+'&resultado=error'); }
  redirect(path);
}


export async function syncDeposits(references: string[]) {
  if (!mpEnabled() || !(await authorizedAdmin())) return false;
  const entries = z.array(z.tuple([z.uuidv4(), z.enum(['quote_ready','review','rejected'])]))
    .min(1).max(3).parse(references.map(ref => ref.split(':')));
  const ids = entries.map(([id]) => id);
  const { rows } = await database().query(
    `SELECT o.id, o.production_stage, c.checkout_url
     FROM public.orders o LEFT JOIN public.deposit_checkouts c ON c.order_id=o.id
     WHERE o.id = ANY($1::uuid[])`, [ids]
  );
  await Promise.all(rows.map(async row => {
    if (!row.production_stage && row.checkout_url) await refreshDeposit(row.id);
  }));
  const current = await database().query(
    `SELECT id, ${paymentStageSql} AS state FROM public.orders WHERE id=ANY($1::uuid[])`, [ids]
  );
  const displayed = new Map(entries);
  return current.rows.some(row => displayed.get(row.id) !== row.state);
}


export async function verifyOperation(form: FormData) {
  if (!mpEnabled() || !(await authorizedAdmin())) redirect('/gestion/pedidos');
  const id = z.uuidv4().parse(form.get('id'));
  const operation = String(form.get('payment') ?? '').trim().toUpperCase();
  let verified = false;
  if (/^\d{1,24}$/.test(operation) || isOrderId(operation)) {
    try {
      const result = await database().query('SELECT id FROM public.deposit_checkouts WHERE order_id=$1', [id]);
      const checkout = result.rows[0];
      if (checkout) {
        await reconcilePayment(operation, checkout.id);
        const applied = await database().query('SELECT 1 FROM public.mp_payments WHERE checkout_id=$1 AND applied', [checkout.id]);
        verified = applied.rowCount === 1;
      }
    } catch {
      console.warn('MP: consulta de operación indisponible');
    }
  }
  redirect('/gestion/pedidos?folio=' + id + '&resultado=' + (verified ? 'actualizado' : 'sinacreditar'));
}
