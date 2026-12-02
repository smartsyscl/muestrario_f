'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { database } from '../../db';
import { authorizedAdmin } from '../auth';

const money = z.string().regex(/^[0-9]{1,9}$/).transform(Number);

export async function confirmOrder(form: FormData) {
  if (!authorizedAdmin((await headers()).get('authorization'))) throw new Error('Acceso privado.');
  const id = z.uuidv4().safeParse(form.get('id'));
  if (!id.success) redirect('/gestion/pedidos');
  const path = `/gestion/pedidos?folio=${id.data}`;
  const item = money.pipe(z.number().int().min(1).max(100000000)).safeParse(form.get('item'));
  const shipping = money.pipe(z.number().int().min(0).max(100000000)).safeParse(form.get('shipping'));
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
  } catch {
    console.error('No se pudo confirmar el total del pedido.');
    redirect(`${path}&resultado=error`);
  }
  redirect(`${path}&resultado=${updated ? 'guardado' : 'estado'}`);
}
