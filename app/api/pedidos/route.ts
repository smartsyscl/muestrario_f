import { createHash, randomUUID } from 'node:crypto';
import { database } from '../../db';
import { z } from 'zod';
import catalog from '../../colores.json';
import { communesFor, deliveryFee, regions, shippingEnabled } from '../../delivery';
import { mpEnabled } from '../../mercadopago';
import { variants } from '../../lamparas';
import { allowRequest } from '../../request-limit';
import { scheduleEmailDelivery } from '../../transactional-email';
import { resolveCart } from '../../cart';

export const runtime = 'nodejs';

const maxBodyBytes = 4096;
const availableTones = new Map(catalog.colores.filter(tone => tone.disponible).map(tone => [tone.codigo, tone]));
const schema = z.strictObject({
  delivery: z.discriminatedUnion('method', [
    z.strictObject({ method: z.literal('pickup') }),
    z.strictObject({ method: z.literal('shipping'), region: z.enum(regions), commune: z.string().trim().min(1).max(100), address: z.string().trim().min(1).max(250) })
  ]).refine(d => d.method === 'pickup' || communesFor(d.region).includes(d.commune)).optional(),
  name: z.string().trim().min(1).max(100).regex(/^[^\u0000-\u001f\u007f]+$/u),
  instagram: z.string().trim().regex(/^@?[A-Za-z0-9._]{1,30}$/).optional(),
  email: z.string().trim().max(254).pipe(z.email()),
  phone: z.string().regex(/^\+569[0-9]{8}$/),
  variantId: z.string().refine(id => id === 'custom' || variants.some(variant => variant.id === id)).optional(),
  requestedSize: z.string().trim().min(1).max(300).optional(),
  items: z.array(z.strictObject({ variantId: z.string(), codes: z.array(z.string()).min(1).max(12) })).min(1).max(10).optional(),
  codes: z.array(z.string().refine(code => availableTones.has(code))).min(1).max(12)
    .refine(codes => new Set(codes).size === codes.length)
}).refine(data => (data.variantId === 'custom') === Boolean(data.requestedSize));

function response(data: object, status: number) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function readBody(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(text + decoder.decode());
      bytes += value.byteLength;
      if (bytes > maxBodyBytes) {
        await reader.cancel();
        throw new RangeError('Body too large');
      }
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  if (!(await allowRequest(request.headers, 'orders'))) {
    return response({ error: 'Demasiadas solicitudes o servicio temporalmente indisponible. Intenta más tarde.' }, 429);
  }
  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    return response({ error: 'Origen no permitido.' }, 403);
  }
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return response({ error: 'Envía el pedido como JSON.' }, 415);
  }

  const key = z.uuidv4().safeParse(request.headers.get('idempotency-key'));
  if (!key.success) return response({ error: 'Se requiere un identificador UUID v4 para el intento.' }, 400);

  let body: unknown;
  try {
    body = await readBody(request);
  } catch (error) {
    return error instanceof RangeError
      ? response({ error: 'El pedido supera el tamaño permitido.' }, 413)
      : response({ error: 'El JSON del pedido no es válido.' }, 400);
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) return response({ error: 'Revisa tus datos de contacto, el modelo y los tonos seleccionados.' }, 400);
  if (parsed.data.delivery?.method === 'shipping' && !shippingEnabled()) {
    return response({ error: 'El despacho aún no está disponible. Selecciona retiro en el taller.' }, 400);
  }
  const { name, email, phone, codes, variantId, requestedSize, instagram } = parsed.data;
  const products = parsed.data.items ? resolveCart(parsed.data.items) : null;
  if (parsed.data.items && (!products || products[0].variant.id !== variantId ||
      JSON.stringify(products[0].tones.map(t => t.codigo)) !== JSON.stringify(codes))) {
    return response({ error: 'El carrito cambió. Revisa las lámparas antes de continuar.' }, 400);
  }
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return response({ error: 'El servicio de pedidos no está configurado.' }, 503);

  const tones = codes.map(code => availableTones.get(code)!);
  const pattern = tones.length === 1 ? 'solid' : 'vertical-stripes';
  const variant = variants.find(item => item.id === variantId);
  const identity = variantId ? [name, email, phone, codes, variantId, requestedSize ?? null] : [name, email, phone, codes];
  if (instagram) identity.push(instagram.replace(/^@/, "").toLowerCase());
  const delivery = parsed.data.delivery;
  if (delivery) identity.push(JSON.stringify(delivery));
  if (products && products.length > 1) identity.push(JSON.stringify(products.map(p => ({ variantId: p.variant.id, codes: p.tones.map(t => t.codigo) }))));
  const hash = createHash('sha256').update(JSON.stringify(identity)).digest('hex');

  const checkout = !!(mpEnabled() && variant && delivery);
  const cartPrice = products?.reduce((sum, p) => sum + p.variant.price, 0) ?? variant?.price;
  const storedVariant = products && products.length > 1 ? {
    id: 'cart', modelId: 'cart', modelName: 'Carrito', name: products.length + ' lámparas',
    size: '', price: cartPrice, items: products
  } : variant;
  try {
    const { rows: [order] } = await database().query<{ id: string; order_number: string; status: string }>(
      `INSERT INTO public.orders (id, idempotency_key, request_hash, customer_name, customer_email, customer_phone, tones, pattern, lamp_variant, requested_size, instagram, delivery,status,item_clp,shipping_clp,quote_confirmed_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, CASE WHEN $14::int IS NOT NULL THEN now() END)
       ON CONFLICT (idempotency_key) DO UPDATE SET idempotency_key = EXCLUDED.idempotency_key
         WHERE orders.request_hash = EXCLUDED.request_hash
       RETURNING id, order_number, status`,
      [randomUUID(), key.data, hash, name, email, phone, JSON.stringify(tones), pattern, storedVariant ? JSON.stringify(storedVariant) : null, requestedSize ?? null, instagram?.replace(/^@/, "").toLowerCase() ?? null, delivery ? JSON.stringify({ ...delivery, fee: delivery.method === "shipping" ? deliveryFee : 0 }) : null, checkout ? 'quote_ready' : 'quote_requested', checkout ? cartPrice : null, checkout ? (delivery!.method==='shipping' ? deliveryFee : 0) : null]
    );
    if (!order) return response({ error: 'Este intento ya se usó con otro pedido.' }, 409);
    scheduleEmailDelivery();
    return response({ orderId: order.id, reference: `FF-${order.order_number}`, status: order.status, checkout: checkout && order.status==='quote_ready' }, 200);
  } catch {
    console.error('No se pudo guardar la solicitud de cotización.');
    return response({ error: 'El servicio de pedidos no está disponible. Vuelve a intentar.' }, 503);
  }
}
