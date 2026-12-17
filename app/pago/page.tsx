import Link from 'next/link';
import { refreshDeposit } from '../reconcile-payment';
import Retry from './retry';

export default async function PaymentReturn({ searchParams }: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const { checkout } = await searchParams;
  const result = checkout ? await refreshDeposit(checkout) : null;
  const confirmed = result?.applied && result.deposit_clp > 0;
  return <main className="container management">
    <section className="management-card" style={{maxWidth: 560, margin: '8vh auto', padding: 'clamp(20px,5vw,40px)'}}>
      {result && <strong>Pedido FF-{result.order_number}</strong>}
      <h1 style={{fontSize: 'clamp(28px,5vw,40px)'}}>
        {confirmed ? 'Abono confirmado' : 'Pago por verificar'}
      </h1>
      {confirmed ? <p>Registramos tu abono de <strong>${Number(result.deposit_clp).toLocaleString('es-CL')} CLP</strong>. Tu pedido quedó en la lista del taller.</p>
        : <p>Si Mercado Pago ya acreditó tu pago, conserva el comprobante y evita pagar otra vez. El pedido queda guardado mientras esperamos la confirmación de Mercado Pago.</p>}
      {!confirmed && checkout && <Retry />}
      <Link style={{display: "inline-block", marginTop: 20, padding: "12px 22px", borderRadius: 30, background: "#472c31", color: "white", textDecoration: "none"}} href="/">Volver al muestrario</Link>
    </section>
  </main>;
}
