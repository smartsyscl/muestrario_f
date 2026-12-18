'use server';

import { createHash, randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { authorizedAdmin } from '../../auth';
import { database } from '../../../db';
import { scheduleEmailDelivery } from '../../../transactional-email';
import { variants } from '../../../lamparas';
import catalog from '../../../colores.json';

const amount = z.string().regex(/^\d{1,9}$/).transform(Number).pipe(z.number().max(100000000));
const fields = z.object({
  key: z.uuidv4(), name: z.string().trim().min(1).max(100),
  instagram: z.string().trim().regex(/^@?[a-zA-Z0-9._]{1,30}$/),
  email: z.union([z.literal(''), z.email().max(254)]),
  phone: z.string().regex(/^(?:\+569\d{8})?$/),
  variant: z.string(), codes: z.string().max(100),
});
export async function createManual(form: FormData): Promise<string | { id: string; folio: string }> {
  if (!(await authorizedAdmin())) redirect('/gestion/pedidos');
  const parsed = fields.safeParse(Object.fromEntries(form));
  if (!parsed.success) return 'Revisa los datos de contacto.';
  const data = parsed.data;
  const model = variants.find(v => v.id === data.variant);
  const size = data.variant === 'custom' ? String(form.get('size') ?? '').trim() : '';
  if (!model && (data.variant !== 'custom' || !size || size.length > 300)) return 'Selecciona un modelo o indica las medidas.';
  const codes = data.codes.split(',');
  const tones = codes.map(code => catalog.colores.find(t => t.disponible && t.codigo === code));
  if (tones.some(t => !t) || tones.length > 12 || new Set(codes).size !== codes.length) return 'Elige entre 1 y 12 tonos disponibles.';
  const paid = form.get('paid') === 'on';
  const item = amount.safeParse(form.get('item'));
  const shipping = amount.safeParse(form.get('shipping'));
  const date = z.iso.date().safeParse(form.get('date'));
  const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Santiago'}).format(new Date());
  if (paid && (!date.success || date.data > today || !item.data || !shipping.success)) return 'Revisa la fecha del abono, el precio y el despacho.';
  const price = paid ? item.data : null;
  const freight = paid ? shipping.data : null;
  const received = paid ? date.data : null;
  const hash = createHash('sha256').update(JSON.stringify(['manual',data,size,price,freight,received])).digest('hex');

  try {
    const result = await database().query(`
      INSERT INTO public.orders (id,idempotency_key,request_hash,customer_name,instagram,customer_email,customer_phone,
        lamp_variant,requested_size,tones,pattern,status,item_clp,shipping_clp,quote_confirmed_at,
        production_stage,deposited_on,deposit_clp,delivery_date,color_deadline,history,order_source)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,
        CASE WHEN $14::date IS NULL THEN 'quote_requested' ELSE 'quote_ready' END,$12,$13,
        CASE WHEN $14::date IS NOT NULL THEN now() END,CASE WHEN $14::date IS NOT NULL THEN 'queued' END,
        $14,($12::int+1)/2,$14::date+14,$14::date+7,
        jsonb_build_array(jsonb_build_object('event','Pedido creado manualmente','at',now())) ||
        CASE WHEN $14::date IS NULL THEN '[]'::jsonb ELSE jsonb_build_array(jsonb_build_object('event','Abono del 50 % recibido','at',now(),'value',$14::date)) END,'manual')
      ON CONFLICT (idempotency_key) DO UPDATE SET idempotency_key=excluded.idempotency_key
        WHERE orders.request_hash=excluded.request_hash RETURNING id, order_number`,
      [randomUUID(),data.key,hash,data.name,data.instagram.replace(/^@/,'').toLowerCase(),data.email || null,data.phone || null,
       model ? JSON.stringify(model) : null,size || null,JSON.stringify(tones),tones.length===1?'solid':'vertical-stripes',price,freight,received]);
    if (!result.rows.length) return 'Este formulario ya se usó. Revisa la lista de pedidos.';
    scheduleEmailDelivery();
    return { id: result.rows[0].id, folio: 'FF-' + result.rows[0].order_number };
  } catch { return 'No pudimos guardar el pedido. Vuelve a intentarlo.'; }

}
