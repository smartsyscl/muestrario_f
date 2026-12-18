import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { readBalancePayment, reconcileBalancePayment, startBalancePayment } from '../../balance-payments';
import { mpEnabled } from '../../mercadopago';
import { formatClp } from '../../lamparas';
import styles from '../../pago/payment.module.css';

export const metadata: Metadata = {
  title: 'Saldo del pedido · F de Francisca',
  robots: { index: false, follow: false },
  referrer: 'no-referrer'
};

async function pay(token: string) {
  'use server';
  let url: string | null = null;
  try { url = await startBalancePayment(token); }
  catch { console.error('No se pudo iniciar el pago de saldo.'); }
  if (url) redirect(url);
  redirect('/pagar-saldo/' + encodeURIComponent(token) + '?error=1');
}

export default async function BalancePage({ params, searchParams }: {
  params: Promise<{ token: string }>; searchParams: Promise<{ error?: string }>;
}) {
  const { token } = await params;
  const { error } = await searchParams;
  let payment = await readBalancePayment(token);
  let verificationUnavailable = false;
  if (payment?.mp_order_id && ['open','pending'].includes(payment.status)) {
    try {
      const result = await reconcileBalancePayment(payment.mp_order_id);
      verificationUnavailable = result !== 200;
      payment = await readBalancePayment(token);
    } catch { verificationUnavailable = true; }
  }
  const paid = payment?.status === 'paid';
  const review = payment?.status === 'review';
  const pending = payment?.status === 'pending' || verificationUnavailable;
  const available = payment?.status === 'open' && !pending && mpEnabled();
  const title = paid ? 'Saldo confirmado' : review ? 'Pago en revisión'
    : pending ? 'Pago por verificar' : payment?.status === 'void' ? 'Enlace no vigente'
      : payment ? 'Pagar saldo pendiente' : 'Enlace no disponible';
  return <main className={styles.page}>
    <header className={styles.header}><div className={styles.headerInner}>
      <Link className={styles.brand} href="/"><img className={styles.logo} src="/img/email-logo.png" alt="" width="40" height="40" />F de Francisca</Link>
      <span className={styles.headerLabel}>Pago del pedido</span>
    </div></header>
    <div className={styles.content}><article className={styles.card}>
      <div className={styles.intro}>
        <span className={styles.status} data-kind={paid ? 'confirmed' : 'pending'}>{paid ? 'Confirmado' : 'Saldo del pedido'}</span>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.description}>{paid
          ? 'Registramos tu pago final. El taller coordinará contigo la entrega.'
          : pending || review
            ? 'Estamos verificando el resultado. Evita realizar otro pago mientras se confirma.'
            : available
              ? 'Revisa el importe y continúa a Mercado Pago para completar el pago.'
              : 'Este enlace no está disponible para pagar. Contacta al taller si necesitas ayuda.'}</p>
      </div>
      {payment && <section className={styles.details} aria-label="Detalle del saldo">
        <dl className={styles.summary}>
          <div><dt>Pedido</dt><dd>FF-{payment.order_number}</dd></div>
          <div><dt>{paid ? 'Saldo recibido' : 'Saldo del enlace'}</dt><dd>{formatClp.format(payment.amount)} CLP</dd></div>
        </dl>
        {error && <p role="alert">No se pudo iniciar el pago. Consulta el estado antes de reintentar.</p>}
        <div className={styles.actions}>
          {available && <form action={pay.bind(null, token)}>
            <button type="submit" className={styles.primary}>Continuar a Mercado Pago</button>
          </form>}
          {(pending || review) && <Link className={styles.secondary} href={'/pagar-saldo/' + token} prefetch={false}>Consultar estado</Link>}
          <Link className={styles.secondary} href="/">Volver al muestrario</Link>
        </div>
      </section>}
    </article><p className={styles.foot}>F de Francisca · Taller de lámparas</p></div>
  </main>;
}
