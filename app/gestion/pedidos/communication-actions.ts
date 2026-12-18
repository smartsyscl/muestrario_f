'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { database } from '../../db';
import { authorizedAdmin } from '../auth';
import { scheduleEmailDelivery } from '../../transactional-email';

const email = z.string().trim().max(254).pipe(z.email());
const orderId = z.uuidv4();
async function requireAdmin() {
  if (!(await authorizedAdmin())) redirect('/gestion/pedidos');
}

export async function updateCustomerEmail(form: FormData) {
  await requireAdmin();
  const id = orderId.safeParse(form.get('id'));
  if (!id.success) redirect('/gestion/pedidos');
  const path = '/gestion/pedidos?folio=' + id.data;
  const address = email.safeParse(form.get('email'));
  if (!address.success) redirect(path + '&resultado=correo_invalido');
  let saved = false;
  try {
    const result = await database().query(`UPDATE public.orders SET customer_email=$2,revision=revision+1
      WHERE id=$1 AND customer_email IS NOT DISTINCT FROM nullif($3,'')::text`,
      [id.data, address.data, String(form.get('previous') ?? '')]);
    saved = result.rowCount === 1;
  } catch { console.error('No se pudo actualizar el correo del cliente.'); }
  redirect(path + '&resultado=' + (saved ? 'correo_guardado' : 'correo_conflicto'));
}

export async function writeCustomerEmail(form: FormData) {
  await requireAdmin();
  const id = orderId.safeParse(form.get('id'));
  if (!id.success) redirect('/gestion/pedidos');
  const path = '/gestion/pedidos?folio=' + id.data;
  const key = orderId.safeParse(form.get('key'));
  const recipient = email.safeParse(form.get('recipient'));
  const subject = z.string().trim().min(1).max(120).regex(/^[^\r\n]+$/).safeParse(form.get('subject'));
  const body = z.string().trim().min(1).max(4000).safeParse(form.get('body'));
  if (!key.success || !recipient.success || !subject.success || !body.success) redirect(path + '&resultado=correo_invalido');
  let queued = false;
  try {
    const result = await database().query(`WITH target AS (
      SELECT id,order_number,customer_email FROM public.orders WHERE id=$1 AND customer_email=$5 FOR UPDATE
    ) INSERT INTO public.transactional_emails(order_id,event_key,recipient,template,data)
      SELECT id,id::text || ':manual-' || $2::text,customer_email,'custom',
        jsonb_build_object('folio',order_number,'subject',$3::text,'body',$4::text) FROM target
      ON CONFLICT(event_key) DO NOTHING RETURNING id`, [id.data,key.data,subject.data,body.data,recipient.data]);
    queued = result.rowCount === 1;
    if (queued) scheduleEmailDelivery();
  } catch { console.error('No se pudo preparar el mensaje al cliente.'); }
  redirect(path + '&resultado=' + (queued ? 'correo_encolado' : 'correo_conflicto'));
}

export async function updateWorkshopNotifications(form: FormData) {
  await requireAdmin();
  const enabled = form.get('enabled') === 'on';
  const raw = String(form.get('email') ?? '').trim();
  const address = email.safeParse(raw);
  if ((enabled || raw) && !address.success) redirect('/gestion/pedidos?resultado=correo_invalido');
  try {
    await database().query(`UPDATE public.workshop_notification_settings SET enabled=$1,recipient=$2 WHERE singleton`,
      [enabled, address.success ? address.data : null]);
  } catch { redirect('/gestion/pedidos?resultado=error'); }
  redirect('/gestion/pedidos?resultado=avisos_guardados');
}
