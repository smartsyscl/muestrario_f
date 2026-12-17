import Link from 'next/link';
import { redirect } from 'next/navigation';
import { refreshDeposit } from '../reconcile-payment';
import Retry from './retry';

async function retryPayment(checkout: string, operation?: string) {
  'use server';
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

export default async function PaymentReturn({ searchParams }: {
  searchParams: Promise<{ checkout?: string; payment_id?: string; collection_id?: string }>;
}) {
  const { checkout, payment_id, collection_id } = await searchParams;
  const result = checkout ? await refreshDeposit(checkout, payment_id ?? collection_id) : null;
  const confirmed = result?.applied && result.deposit_clp > 0;
  const rejected = result?.rejected && !confirmed;
  const reviewing = result?.state === 'review';
  const title = confirmed ? 'Abono confirmado' : rejected ? 'Pago rechazado' : reviewing ? 'Pago en revisión' : 'Pago por verificar';
  return <main className="container management">
    <section className="management-card" style={{maxWidth: 560, margin: '8vh auto', padding: 'clamp(20px,5vw,40px)'}}>
      {result && <strong>Pedido FF-{result.order_number}</strong>}
      <h1 style={{fontSize: 'clamp(28px,5vw,40px)'}}>{title}</h1>
      {confirmed && <p>Registramos tu abono de <strong>${Number(result.deposit_clp).toLocaleString('es-CL')} CLP</strong>. Tu pedido quedó en la lista del taller.</p>}
      {rejected && checkout && <>
        <p>Mercado Pago rechazó el abono de <strong>${Number(result.amount).toLocaleString('es-CL')} CLP</strong>. Guardamos tu pedido y los colores que elegiste.</p>
        {result.canRetry && <form action={retryPayment.bind(null, checkout, payment_id ?? collection_id)}>
          <button className="btn quote-button" style={{width:'100%', marginBlock:16}}>Elegir otro medio de pago</button>
        </form>}
      </>}
      {!confirmed && !rejected && <>
        <p>{reviewing
          ? 'Tu abono está en revisión. Guardamos el pedido y actualizaremos su estado cuando Mercado Pago confirme el resultado. Evita pagar otra vez.'
          : 'Guardamos tu pedido. Si ya pagaste, conserva el comprobante y evita pagar otra vez mientras recibimos la confirmación.'}</p>
        {checkout && <Retry />}
      </>}
      <Link style={{display: "inline-block", marginTop: 12, color: "#472c31"}} href="/">Volver al muestrario</Link>
    </section>
  </main>;
}
