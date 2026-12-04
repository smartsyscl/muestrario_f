import type { Metadata } from 'next';
import { z } from 'zod';
import { database } from '../../db';
import { formatClp } from '../../lamparas';
import { adminConfigured, authorizedAdmin } from '../auth';
import { confirmOrder, login, logout } from './actions';

export const metadata: Metadata = {
  title: 'Gestión de cotizaciones · F de Francisca',
  robots: { index: false, follow: false }
};

import { Desk, type Params } from './desk';
import { ProductionForm, type Production } from './production';
import { todaySql } from './workshop';
import Link from 'next/link';
import './workshop.css';

type Order = Production & {
  id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  lamp_variant: {
    modelName: string;
    name: string;
    size: string;
    price: number;
  } | null;
  requested_size: string | null;
  tones: { codigo: string; nombre: string; hex: string }[];
  status: 'quote_requested' | 'quote_ready';
  item_clp: number | null;
  shipping_clp: number | null;
};

const messages: Record<string, string> = {
  actualizado: 'Pedido actualizado.',
  conflicto:
    'El pedido cambió o el plazo venció. Revisa los datos antes de continuar.',
  datos: 'Revisa las fechas, los códigos o los montos ingresados.',
  guardado: 'Importe confirmado. El pedido quedó listo para cobrar.',
  importe:
    'Ingresa montos enteros en pesos chilenos. El despacho puede ser cero.',
  estado: 'El importe de este pedido ya está confirmado.',
  error: 'No pudimos guardar el cambio. Intenta nuevamente.'
};

export default async function OrdersPage({
  searchParams
}: {
  searchParams: Promise<Params>;
}) {
  const params = await searchParams;
  const { folio, resultado } = params;
  if (!(await authorizedAdmin())) {
    return (
      <main className="container management">
        <section className="management-card management-login">
          <h1>Acceso a cotizaciones</h1>
          {adminConfigured() ? (
            <form className="quote-form" action={login}>
              <label>
                Usuario
                <input name="username" autoComplete="username" required />
              </label>
              <label>
                Contraseña
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </label>
              {resultado === 'acceso' && (
                <p role="alert">Revisa el usuario y la contraseña.</p>
              )}
              <button className="btn quote-button" type="submit">
                Ingresar
              </button>
            </form>
          ) : (
            <p role="status">
              El acceso privado no está habilitado en este despliegue.
            </p>
          )}
        </section>
      </main>
    );
  }
  const id = z.uuidv4().safeParse(folio);
  let order: Order | undefined;
  let lookupMessage =
    folio && !id.success
      ? 'Revisa el número de pedido e inténtalo nuevamente.'
      : '';
  if (id.success) {
    try {
      const result = await database().query<Order>(
        `SELECT id, customer_name, customer_email, customer_phone,
                lamp_variant, requested_size, tones, status, item_clp, shipping_clp, order_number, instagram, revision, history, production_stage, deposit_clp, adjustment_clp, balance_received, delivery_date::text AS due, color_deadline::text AS cutoff, ${todaySql}::text AS today
         FROM public.orders WHERE id = $1`,
        [id.data]
      );
      order = result.rows[0];
      if (!order)
        lookupMessage = 'No encontramos una cotización con ese número.';
    } catch {
      console.error('No se pudo consultar el pedido.');
      lookupMessage = 'La consulta está temporalmente indisponible.';
    }
  }
  const message =
    typeof resultado === 'string' && Object.hasOwn(messages, resultado)
      ? messages[resultado]
      : '';
  const price = order?.item_clp;
  const shipping = order?.shipping_clp;
  const total = price != null && shipping != null ? price + shipping : null;

  return (
    <main className="container management work-desk">
      <div className="management-heading">
        <h1>Agenda del taller</h1>
        <form action={logout}>
          <button className="btn" type="submit">
            Cerrar sesión
          </button>
        </form>
      </div>
      <nav className="work-nav" aria-label="Taller">
        {[
          ['', 'Resumen'],
          ['pedidos', 'Pedidos'],
          ['agenda', 'Agenda']
        ].map(([key, label]) => (
          <Link
            key={label}
            aria-current={
              (folio ? 'pedidos' : (params.vista ?? '')) === key
                ? 'page'
                : undefined
            }
            href={'/gestion/pedidos' + (key ? '?vista=' + key : '')}
          >
            {label}
          </Link>
        ))}
      </nav>
      {!folio &&
        (await Desk({ params }).catch(() => (
          <p role="alert">
            No pudimos cargar la agenda. Revisa la conexión y la migración del
            taller.
          </p>
        )))}
      {lookupMessage && <p role="status">{lookupMessage}</p>}
      {order && (
        <div className="management-grid">
          <section className="management-card" aria-labelledby="order-title">
            <h2 id="order-title">Detalle del pedido</h2>
            <p className="quote-reference">FF-{order.order_number}</p>
            <dl>
              <dt>Contacto</dt>
              <dd>
                {order.customer_name} {order.instagram && '@' + order.instagram}{' '}
                · {order.customer_email} · {order.customer_phone}
              </dd>
              <dt>Lámpara</dt>
              <dd>
                {order.lamp_variant
                  ? `${order.lamp_variant.modelName} · ${order.lamp_variant.name} · ${order.lamp_variant.size}`
                  : (order.requested_size ?? 'Sin modelo especificado')}
              </dd>
              {order.lamp_variant && (
                <>
                  <dt>Precio de referencia</dt>
                  <dd>{formatClp.format(order.lamp_variant.price)} CLP</dd>
                </>
              )}
            </dl>
            <h3>Tonos en orden</h3>
            <ol className="management-tones">
              {order.tones.map((tone) => (
                <li key={tone.codigo}>
                  {tone.nombre} · #{tone.codigo}
                </li>
              ))}
            </ol>
          </section>
          <section className="management-card" aria-labelledby="total-title">
            <h2 id="total-title">
              {total === null
                ? 'Confirmar importe'
                : order.production_stage
                  ? 'Importe del pedido'
                  : 'Listo para cobrar'}
            </h2>
            {message && <p role="status">{message}</p>}
            {total === null ? (
              <form className="quote-form" action={confirmOrder}>
                <input type="hidden" name="id" value={order.id} />
                <label>
                  Lámpara (CLP)
                  <input
                    name="item"
                    type="number"
                    min={1}
                    max={100000000}
                    step={1}
                    required
                  />
                </label>
                <label>
                  Despacho (CLP)
                  <input
                    name="shipping"
                    type="number"
                    min={0}
                    max={100000000}
                    step={1}
                    required
                  />
                </label>
                <p>
                  Confirma ambos montos. Una vez guardado, el importe queda fijo
                  en el pedido.
                </p>
                <button className="btn quote-button" type="submit">
                  Confirmar total
                </button>
              </form>
            ) : (
              <dl>
                <dt>Lámpara</dt>
                <dd>{formatClp.format(price!)} CLP</dd>
                <dt>Despacho</dt>
                <dd>{formatClp.format(shipping!)} CLP</dd>
                <dt>Total confirmado</dt>
                <dd>
                  <strong>{formatClp.format(total)} CLP</strong>
                </dd>
              </dl>
            )}
          </section>
          <ProductionForm order={order} total={total} />
        </div>
      )}
    </main>
  );
}
