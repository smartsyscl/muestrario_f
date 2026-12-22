'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { database } from '../../db';
import { communesFor } from '../../delivery';
import { authorizedAdmin } from '../auth';

export async function updateClient(form: FormData) {
  if (!(await authorizedAdmin())) redirect('/gestion/pedidos');
  const id = z.uuidv4().safeParse(form.get('id'));
  if (!id.success) redirect('/gestion/pedidos');
  const path = '/gestion/pedidos?folio=' + id.data + '&resultado=';
  const revision = z.coerce.number().int().nonnegative().safeParse(form.get('revision'));
  const name = z.string().trim().min(1).max(100).safeParse(form.get('name'));
  const email = z.string().trim().max(254).pipe(z.email()).safeParse(form.get('email'));
  const phone = z.string().regex(/^\+569[0-9]{8}$/).safeParse(form.get('phone'));
  const instagram = String(form.get('instagram') ?? '').trim().replace(/^@/, '').toLowerCase();
  const region = String(form.get('region') ?? '').trim();
  const commune = String(form.get('commune') ?? '').trim();
  const address = String(form.get('address') ?? '').trim();
  const shipping = form.get('shipping') === 'true';
  if (!revision.success || !name.success || !email.success || !phone.success ||
      (instagram && !/^[a-z0-9._]{1,30}$/.test(instagram)) ||
      (shipping && (!communesFor(region).includes(commune) || !address || address.length > 200))) redirect(path + 'datos');
  let saved = false;
  try {
    const result = await database().query(`UPDATE public.orders SET customer_name=$3, customer_email=$4,
      customer_phone=$5, instagram=nullif($6,''), delivery=CASE WHEN delivery->>'method'='shipping' AND $7
        THEN delivery || jsonb_build_object('region',$8::text,'commune',$9::text,'address',$10::text)
        ELSE delivery END, revision=revision+1,
      history=history || jsonb_build_array(jsonb_build_object('event','Datos del cliente actualizados','at',now(),'reason',''))
      WHERE id=$1 AND revision=$2`,
      [id.data,revision.data,name.data,email.data,phone.data,instagram,shipping,region,commune,address]);
    saved = result.rowCount === 1;
  } catch { console.error('No se pudieron actualizar los datos del cliente.'); }
  redirect(path + (saved ? 'actualizado' : 'conflicto'));
}
