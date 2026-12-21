import Link from 'next/link';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { z } from 'zod';
import { allowRequest } from '../request-limit';
import { refreshDeposit } from '../reconcile-payment';
import Retry from './retry';
import styles from './payment.module.css';

async function retryPayment(checkout: string, operation?: string) {
  'use server';
  if (!(await allowRequest(await headers(), 'payment-return'))) redirect('/pago');
  const current = await refreshDeposit(checkout, operation);
  if (current?.canRetry) {
    const url = new URL(current.checkout_url);
    if (/^https:\/\/(www|sandbox)\.mercadopago\.(cl|com)$/.test(url.origin) &&
        url.pathname.startsWith('/checkout/') && !url.username && !url.password) {
      redirect(url.href);
    }
  }
  redirect('/pago?checkout=' + encodeURIComponent(checkout));
}

function StatusIcon({ kind }: { kind: 'confirmed' | 'rejected' | 'pending' }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    {kind === 'confirmed' ? <path d="m8 12 3 3 5-6" />
      : kind === 'rejected' ? <path d="m9 9 6 6m0-6-6 6" />
      : <path d="M12 7v5l3 2" />}
  </svg>;
}

export default async function PaymentReturn({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const checkout = typeof params.checkout === 'string' && z.uuidv4().safeParse(params.checkout).success ? params.checkout : undefined;
  const numericId = (value: unknown) => typeof value === 'string' && /^\d{1,24}$/.test(value) ? value : undefined;
  const payment_id = numericId(params.payment_id);
  const collection_id = numericId(params.collection_id);
  const clean = new URLSearchParams();
  if (checkout) clean.set('checkout', checkout);
  if (payment_id) clean.set('payment_id', payment_id);
  else if (collection_id) clean.set('collection_id', collection_id);
  if (Object.keys(params).some(key => !clean.has(key) || params[key] !== clean.get(key))) {
    redirect('/pago' + (clean.size ? '?' + clean.toString() : ''));
  }
  const operation = payment_id ?? collection_id;
  const permitted = checkout && await allowRequest(await headers(), 'payment-return');
  const result = permitted ? await refreshDeposit(checkout, operation) : null;
  const confirmed = !!(result?.applied && result.deposit_clp > 0);
  const rejected = !!(result?.rejected && !confirmed);
  const reviewing = result?.state === 'review';
  const kind = confirmed ? 'confirmed' : rejected ? 'rejected' : 'pending';
  const title = confirmed ? 'Abono confirmado' : rejected ? 'Pago rechazado'
    : reviewing ? 'Pago en revisión' : result ? 'Pago por verificar' : 'No pudimos verificar el pago';
  const description = confirmed
    ? 'Recibimos tu abono. Tu pedido ya está registrado en la agenda del taller.'
    : rejected
      ? 'Mercado Pago rechazó el abono. Tu pedido y los colores elegidos siguen guardados.'
      : reviewing
        ? 'Mercado Pago está revisando el abono. Evita pagar nuevamente mientras se confirma el resultado.'
        : result
          ? 'Tu pedido está guardado. Si ya pagaste, conserva el comprobante y evita pagar otra vez mientras verificamos.'
          : 'Si ya realizaste el pago, conserva tu comprobante y evita repetirlo mientras verificamos el estado.';
  const amount = confirmed ? result?.deposit_clp : result?.amount;

  return <main className={styles.page}>
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <Link className={styles.brand} href="/">
          <img className={styles.logo} src="/img/email-logo.png" alt="" width="40" height="40" />
          F de Francisca
        </Link>
        <span className={styles.headerLabel}>Seguimiento del pedido</span>
      </div>
    </header>
    <div className={styles.content}>
      <article className={styles.card}>
        <div className={styles.hero}>
          <div className={styles.intro}>
            <span className={styles.status} data-kind={kind}>
              <StatusIcon kind={kind} />
              {confirmed ? 'Confirmado' : rejected ? 'Rechazado' : reviewing ? 'En revisión' : 'Por verificar'}
            </span>
            <h1 className={styles.title}>{title}</h1>
            <p className={styles.description}>{description}</p>
          </div>
          <div className={styles.art}>
            <img src="/img/payment-lamp.webp" width="960" height="750"
              alt="Detalle de una pantalla de lámpara tejida en rosa y verde" />
          </div>
        </div>
        <section className={styles.details} aria-labelledby="payment-detail">
          {result && <>
            <h2 id="payment-detail">Detalle del pedido</h2>
            <dl className={styles.summary}>
              <div><dt>Folio</dt><dd>FF-{result.order_number}</dd></div>
              {amount != null && <div>
                <dt>{confirmed ? 'Abono recibido' : 'Abono esperado'}</dt>
                <dd>{Number(amount).toLocaleString('es-CL')} CLP</dd>
              </div>}
            </dl>
          </>}
          <div className={styles.next}>
            <h2>{confirmed ? '¿Qué sigue?' : rejected ? 'Cómo continuar' : 'Siguiente paso'}</h2>
            <p>{confirmed
              ? 'El taller preparará tu lámpara y coordinará contigo la entrega.'
              : rejected
                ? result?.canRetry
                  ? 'Puedes elegir otro medio de pago para el mismo pedido.'
                  : 'Consulta el estado antes de intentar otro pago.'
                : 'La confirmación puede tardar unos minutos. Consulta el estado antes de realizar otro pago.'}</p>
          </div>
          <div className={styles.actions}>
            {rejected && checkout && result?.canRetry && <form action={retryPayment.bind(null, checkout, operation)}>
              <button className={styles.primary} type="submit">Elegir otro medio de pago</button>
            </form>}
            {!confirmed && checkout && (!rejected || !result?.canRetry) && <Retry manual={rejected || !result} />}
            <Link className={confirmed ? styles.primary : styles.secondary} href="/">Volver al muestrario</Link>
          </div>
        </section>
      </article>
      <p className={styles.foot}>F de Francisca · Taller de lámparas</p>
    </div>
  </main>;
}
