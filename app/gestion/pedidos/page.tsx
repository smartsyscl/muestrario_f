import { paymentStageSql } from '../../payment-stage';
import { DepositSync } from './deposit-sync';
import { refreshDeposit } from '../../reconcile-payment';
import type { Metadata } from 'next';
import { z } from 'zod';
import { database } from '../../db';
import { formatClp } from '../../lamparas';
import { configurationIssue, authorizedAdmin } from '../auth';
import { completeContact, login, logout } from './actions';
import VerifyForm from './verify-form';

export const metadata: Metadata = {
  title: 'Gestión de cotizaciones · F de Francisca',
  robots: { index: false, follow: false }
};

import { mpEnabled, mpMode } from '../../mercadopago';
import { QuotePrice } from './quote-price';
import { Desk, type Params } from './desk';
import { Analytics } from './analytics';
import { PaymentAlerts } from './payment-alerts';
import { EmailStatus } from './email-status';
import { CustomerCommunication } from './communication';
import { ClientSettings } from './client-settings';
import MobileNavigation from '../mobile-navigation';
import { ProductionForm, type Production } from './production';
import { StageTrail } from './stage';
import { todaySql } from './workshop';
import Link from 'next/link';
import './workshop.css';
import { refreshOrderBalance } from '../../balance-payments';
import styles from './access.module.css';
import type { CartProduct } from '../../cart';

type Order = Production & {
  id: string;
  delivery: { method: 'pickup' | 'shipping'; fee: number; region?: string; commune?: string; address?: string } | null;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string | null;
  lamp_variant: {
    modelName: string;
    name: string;
    size: string;
    price: number;
    items?: CartProduct[];
  } | null;
  requested_size: string | null;
  tones: { codigo: string; nombre: string; hex: string }[];
  status: 'quote_requested' | 'quote_ready';
  item_clp: number | null;
  shipping_clp: number | null;
};

const messages: Record<string, string> = {
  correo_invalido: 'Revisa el correo, el asunto y el mensaje.',
  correo_guardado: 'Correo del cliente actualizado.',
  correo_conflicto: 'No se pudo guardar. Revisa el pedido o espera a que termine un envío en curso.',
  correo_encolado: 'Mensaje añadido a la cola de envío.',
  avisos_guardados: 'Preferencias de avisos guardadas.',
  sinacreditar: 'Mercado Pago aún no confirmó esta operación para el pedido. Revisa el número del comprobante.',
  actualizado: 'Pedido actualizado.',
  conflicto:
    'El pedido cambió o el plazo venció. Revisa los datos antes de continuar.',
  datos: 'Revisa las fechas, los códigos o los montos ingresados.',
  guardado: 'Importe confirmado. El pedido quedó listo para cobrar.',
  importe:
    'Ingresa montos enteros en pesos chilenos. El despacho puede ser cero.',
  estado: 'El importe de este pedido ya está confirmado.',
  error: 'No pudimos guardar el cambio. Intenta nuevamente.',
  clave_restaurada: 'Contraseña actualizada. Ingresa nuevamente.'
};

export default async function OrdersPage({
  searchParams
}: {
  searchParams: Promise<Params>;
}) {
  const params = await searchParams;
  const { folio, resultado } = params;
  if (!(await authorizedAdmin())) {
    const issue = configurationIssue();
    return (
      <main className={styles.page}>
        <div className={styles.panel}>
          <section className={styles.entry} aria-labelledby="access-heading">
            <div className={styles.brand}>
              <img src="/img/favicon.png" alt="" width="44" height="44" />
              F de Francisca
            </div>
            <div className={styles.content}>
              <h1 id="access-heading">Acceso al taller</h1>
              {!issue ? (
                <>
                  {resultado === 'codigo' || resultado === 'codigo_invalido' ? <>
                    <p className={styles.intro}>Ingresa el código de ocho dígitos enviado al correo autorizado.</p>
                    <VerifyForm className={styles.form}>
                      <label>Código de acceso<input name="code" inputMode="numeric" autoComplete="one-time-code"
                        pattern="[0-9]{8}" maxLength={8} required /></label>
                      {resultado === 'codigo_invalido' && <p className={styles.notice} role="alert">Código inválido o vencido.</p>}
                      <button type="submit">Verificar acceso</button>
                    </VerifyForm>
                    <Link className={styles.back} href="/gestion/pedidos">Volver al ingreso</Link>
                  </> : <>
                  <p className={styles.intro}>Ingresa a la agenda del taller para gestionar tus pedidos.</p>
                  {resultado === 'clave_restaurada' && <p role="status">Contraseña actualizada. Ingresa nuevamente.</p>}
                  <form className={styles.form} action={login}>
                    <label>Usuario
                      <input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="gestion" required />
                    </label>
                    <label>Contraseña
                      <input name="password" type="password" autoComplete="current-password" required />
                    </label>
                    {resultado === 'acceso' && (
                      <p className={styles.notice} role="alert">Revisa el usuario y la contraseña.</p>
                    )}
                    {resultado === 'limitado' && <p className={styles.notice} role="alert">No se pudo validar el acceso en este momento. Espera 15 minutos y vuelve a intentar. Si persiste, revisa la configuración del servidor.</p>}
                    {resultado === 'espera' && <p className={styles.notice} role="alert">Ya se solicitó un código. Espera un minuto antes de solicitar otro.</p>}
                    {resultado === 'base' && <p className={styles.notice} role="alert">No pudimos preparar el código. Revisa la conexión y la migración 019 en Neon.</p>}
                    {resultado === 'correo' && <p className={styles.notice} role="alert">No pudimos enviar el código. Revisa Resend y el remitente en Vercel.</p>}
                    <button type="submit">Solicitar código de acceso</button>
                  </form>
                  <Link className={styles.back} href="/gestion/recuperar">Olvidé mi contraseña</Link>
                  </>}
                </>
              ) : (
                <p className={styles.notice} role="status">El acceso al taller no está disponible. Contacta al administrador.</p>
              )}
            </div>
          </section>
          <div className={styles.studio} aria-hidden="true">
            <span className={styles.pendant} />
            <span className={styles.pendant} />
          </div>
        </div>
      </main>
    );
  }
  const { rows: accountRows } = await database().query<{ has_avatar: boolean }>(
    'SELECT avatar_webp IS NOT NULL AS has_avatar FROM public.admin_account WHERE singleton');
  const id = z.uuidv4().safeParse(folio);
  let order: Order | undefined;
  let lookupMessage =
    folio && !id.success
      ? 'Revisa el número de pedido e inténtalo nuevamente.'
      : '';
  if (id.success) {
    try {
      await refreshDeposit(id.data);
      await refreshOrderBalance(id.data);
      const result = await database().query<Order>(
        `SELECT ${paymentStageSql} AS state, id, customer_name, customer_email, customer_phone,
                to_jsonb(orders)->>'production_started_on' AS started, deposited_on::text AS paid,
                EXISTS (SELECT 1 FROM public.deposit_checkouts c WHERE c.order_id=orders.id AND c.checkout_url IS NOT NULL) AS online,
                delivery, deposit_on_item, lamp_variant, requested_size, tones, status, item_clp, shipping_clp, order_number, instagram, revision, history, production_stage, deposit_clp, adjustment_clp, balance_received, delivery_date::text AS due, color_deadline::text AS cutoff, ${todaySql}::text AS today,
                CASE WHEN EXISTS (SELECT 1 FROM public.order_payment_alerts x
                  JOIN public.order_payment_attempts a ON a.id=x.attempt_id JOIN public.order_payment_intents i ON i.id=a.intent_id
                  WHERE i.order_id=orders.id AND x.reviewed_at IS NULL) THEN 'review'
                  ELSE (SELECT status FROM public.order_payment_intents i WHERE i.order_id=orders.id AND i.purpose='balance'
                  ORDER BY created_at DESC,id DESC LIMIT 1) END AS balance_payment_status,
                EXISTS (SELECT 1 FROM public.order_payment_intents i JOIN public.order_payment_attempts a ON a.intent_id=i.id
                  WHERE i.order_id=orders.id AND a.status IN ('creating','created','pending','review')) AS balance_attempt_active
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
      <MobileNavigation active={folio ? 'Pedidos' : params.vista === 'pedidos' ? 'Pedidos' : params.vista === 'agenda' ? 'Agenda' : params.vista === 'analiticas' ? 'Analíticas' : 'Resumen'} />
      <aside className="work-rail">
        <img
          className="work-mark"
          src="/img/favicon.png"
          width="42"
          height="42"
          alt="F de Francisca"
        />
        <nav className="work-nav" aria-label="Taller">
          {[
            ['', 'Resumen'],
            ['pedidos', 'Pedidos'],
            ['agenda', 'Agenda'],
            ['analiticas', 'Analíticas']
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
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path
                  d={
                    key === 'analiticas'
                      ? 'M3 20h18 M6 16v-5 M12 16V5 M18 16V8'
                      : key === 'agenda'
                      ? 'M4 6h16v15H4z M4 10h16 M8 3v5 M16 3v5 M8 14h2 M14 14h2'
                      : key === 'pedidos'
                        ? 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h5'
                        : 'M3 4h7v7H3z M14 4h7v7h-7z M3 15h7v6H3z M14 15h7v6h-7z'
                  }
                />
              </svg>
              {label}
            </Link>
          ))}
          <Link href="/gestion/blog">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 3h12a2 2 0 0 1 2 2v16H6a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2z M3 17h16 M7 7h8 M7 11h8" /></svg>
            Blog
          </Link>
        </nav>
      </aside>
      <div className="work-pane">
        <header className="management-heading">
          <h1>Agenda del taller</h1>
          <div className="account-header-actions">
          <details className="account-menu">
          <summary className="account-link">
            {accountRows[0]?.has_avatar
              ? <img src="/gestion/cuenta/foto" width="30" height="30" alt="" />
              : <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="12" cy="8" r="3.5" /><path d="M5 20v-2a7 7 0 0 1 14 0v2" /></svg>}
            Mi cuenta
            <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>
          </summary>
          <div className="account-menu-panel">
            <Link href="/gestion/cuenta#perfil">Perfil</Link>
            <Link href="/gestion/cuenta#seguridad">Seguridad y contraseña</Link>
            <Link href="/gestion/cuenta#avisos">Avisos de pedidos</Link>
          <form action={logout}>
            <button className="account-logout" type="submit">
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M10 4H5v16h5 M9 12h12 M17 8l4 4-4 4" /></svg>
              <span className="logout-label">Cerrar sesión</span>
            </button>
          </form>
          </div>
          </details>
          </div>
        </header>
        {await PaymentAlerts()}
        {await EmailStatus({ status: params.correo })}
        {message && <p role="status">{message}</p>}
        {!folio &&
          (await (params.vista === 'analiticas' ? Analytics({ params }) : Desk({ params })).catch(() => (
            <p role="alert">
              No pudimos cargar la agenda. Revisa la conexión y la migración del
              taller.
            </p>
          )))}
        {lookupMessage && <p role="status">{lookupMessage}</p>}
        {order && (
          <div className="management-grid dossier">
            <header className="dossier-head">
              <div>
                <h2>Pedido FF-{order.order_number}</h2>
                <p>{order.customer_name}</p>
              </div>
              <ClientSettings order={order} />
              <StageTrail
                key={order.state}
                stage={order.state}
              />
              <a
                className="dossier-jump"
                href={total === null ? '#total-title' : '#production-panel'}
              >
                {total === null ? 'Revisar importe' : 'Ir a producción'}
              </a>
            </header>
            <section className="management-card" aria-labelledby="order-title">
              <h2 id="order-title">Detalle del pedido</h2>

              <dl>
                <dt>Contacto</dt>
                <dd>
                  <span>
                    {order.customer_name}{' '}
                    {order.instagram && '@' + order.instagram}
                  </span>
                  <span>{order.customer_email}</span>
                  <span>{order.customer_phone}</span>
                  {(!order.customer_email || !order.customer_phone) && <details>
                    <summary>Completar contacto</summary>
                    <form action={completeContact} className="quote-form">
                      <input type="hidden" name="id" value={order.id} />
                      {!order.customer_email && <label>Correo electrónico<input name="email" type="email" maxLength={254} /></label>}
                      {!order.customer_phone && <label>Celular<input name="phone" type="tel" placeholder="+56912345678" pattern="[+]569[0-9]{8}" /></label>}
                      <button className="btn">Guardar contacto</button>
                    </form>
                  </details>}
                </dd>
                {order.delivery && <><dt>Entrega</dt><dd>{order.delivery.method === 'pickup' ? 'Retiro en el taller' : [order.delivery.address, order.delivery.commune, order.delivery.region].join(', ')}</dd></>}
                <dt>{order.lamp_variant?.items ? 'Lámparas' : 'Lámpara'}</dt>
                <dd>
                  {order.lamp_variant?.items ? <ul className="checkout-products">
                    {order.lamp_variant.items.map((item, index) => <li key={index}>
                      <strong>{item.variant.modelName} · {item.variant.name}</strong>
                      <p>{item.variant.size} · {formatClp.format(item.variant.price)}</p>
                      <p>{item.tones.map(t => t.nombre + ' #' + t.codigo).join(', ')}</p>
                    </li>)}
                  </ul> : order.lamp_variant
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
              {!order.lamp_variant?.items && <><h3>Tonos en orden</h3>
              <ol className="management-tones">
                {order.tones.map((tone) => (
                  <li key={tone.codigo}>
                    <i
                      className="tone-dot"
                      aria-hidden="true"
                      style={{ backgroundColor: tone.hex }}
                    />
                    {tone.nombre} · #{tone.codigo}
                  </li>
                ))}
              </ol></>}
            </section>
            <CustomerCommunication id={order.id} email={order.customer_email} />
            <section className="management-card" aria-labelledby="total-title">
              <h2 id="total-title">
                {total === null
                  ? 'Confirmar importe'
                  : order.production_stage
                    ? 'Importe del pedido'
                    : order.online ? 'Resumen del pago' : 'Listo para cobrar'}
              </h2>
              {total === null ? (
                <QuotePrice
                  key={order.id}
                  id={order.id}
                  suggestedShipping={order.delivery?.fee}
                  depositOnItem={order.deposit_on_item}
                  catalogPrice={order.lamp_variant?.price}
                />
              ) : (
                <dl>
                  {order.delivery && <><dt>Entrega</dt><dd>{order.delivery.method === 'pickup' ? 'Retiro en el taller' : [order.delivery.address, order.delivery.commune, order.delivery.region].join(', ')}</dd></>}
                <dt>{order.lamp_variant?.items ? 'Lámparas' : 'Lámpara'}</dt>
                  <dd>{formatClp.format(price!)} CLP</dd>
                  <dt>Despacho</dt>
                  <dd>{formatClp.format(shipping!)} CLP</dd>
                  <dt>Total confirmado</dt>
                  <dd>
                    <strong>{formatClp.format(total)} CLP</strong>
                  </dd>
                </dl>
              )}
              {mpEnabled() && order.deposit_on_item && total !== null && !order.production_stage && !order.online && (
                <form action="/gestion/pedidos/abono" method="post">
                  <input type="hidden" name="order" value={order.id} />
                  <button className="btn">Abrir enlace de abono{mpMode() === 'sandbox' ? ' de prueba' : ''}</button>
                </form>
              )}
            </section>
            {order.online && !order.production_stage && <DepositSync references={order.id + ':' + order.state} />}
            <ProductionForm order={order} total={total} products={order.lamp_variant?.items} />
          </div>
        )}
      </div>
    </main>
  );
}
