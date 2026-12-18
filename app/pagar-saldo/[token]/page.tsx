import Link from 'next/link';
import { cookies } from 'next/headers';
import type { Metadata } from 'next';
import { readBalancePayment, reconcileBalancePayment } from '../../balance-payments';
import { balanceChallengeCookie, balanceSessionCookie, hasBalanceAccess } from '../../balance-access';
import { closeAccess, confirmCode, payBalance, requestCode } from '../actions';
import { mpEnabled } from '../../mercadopago';
import { formatClp } from '../../lamparas';
import styles from '../../pago/payment.module.css';

export const metadata: Metadata = {
  title: 'Saldo del pedido · F de Francisca',
  robots: { index: false, follow: false },
  referrer: 'no-referrer'
};

export default async function BalancePage({ params, searchParams }: {
  params: Promise<{ token: string }>; searchParams: Promise<{ error?: string; sent?: string }>;
}) {
  const { token } = await params;
  const { error, sent } = await searchParams;
  const jar = await cookies();
  let authorized = false;
  try { authorized = await hasBalanceAccess(token, jar.get(balanceSessionCookie)?.value); }
  catch { console.error('No se pudo comprobar el acceso al saldo.'); }
  if (!authorized) return <main className={styles.page}>
    <header className={styles.header}><div className={styles.headerInner}>
      <Link className={styles.brand} href="/"><img className={styles.logo} src="/img/email-logo.png" alt="" width="40" height="40" />F de Francisca</Link>
    </div></header>
    <div className={styles.content}><article className={styles.card}>
      <div className={styles.intro}>
        <span className={styles.status}>Acceso seguro</span>
        <h1 className={styles.title}>Verifica tu correo</h1>
        <p className={styles.description}>Para consultar el saldo, solicita un código al correo registrado en el pedido.</p>
      </div>
      <section className={styles.details} aria-label="Verificación de correo">
        {sent && <p role="status">Enviamos un código al correo registrado. Vence en 10 minutos.</p>}
        {error && <p role="alert">{error === 'code'
          ? 'El código no es válido o venció. Solicita uno nuevo si es necesario.'
          : 'No pudimos completar la verificación. Espera un momento e intenta nuevamente.'}</p>}
        {jar.get(balanceChallengeCookie)?.value && <form action={confirmCode.bind(null, token)}>
          <label htmlFor="balance-code">Código de 8 dígitos</label>
          <input id="balance-code" name="code" inputMode="numeric" autoComplete="one-time-code"
            pattern="[0-9]{8}" maxLength={8} required className={styles.codeInput} />
          <button type="submit" className={styles.primary}>Verificar código</button>
        </form>}
        <form action={requestCode.bind(null, token)}>
          <button type="submit" className={styles.secondary}>Enviar código al correo registrado</button>
        </form>
      </section>
    </article></div>
  </main>;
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
          {available && <form action={payBalance.bind(null, token)}>
            <button type="submit" className={styles.primary}>Continuar a Mercado Pago</button>
          </form>}
          {(pending || review) && <Link className={styles.secondary} href={'/pagar-saldo/' + token} prefetch={false}>Consultar estado</Link>}
          <Link className={styles.secondary} href="/">Volver al muestrario</Link>
          <form action={closeAccess.bind(null, token)}>
            <button type="submit" className={styles.secondary}>Cerrar acceso</button>
          </form>
        </div>
      </section>}
    </article><p className={styles.foot}>F de Francisca · Taller de lámparas</p></div>
  </main>;
}
