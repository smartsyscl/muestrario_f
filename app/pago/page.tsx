import Link from 'next/link';

export default function PaymentReturn() {
  return <main className="container management"><section className="management-card">
    <h1>Volviste de Mercado Pago</h1>
    <p>Consulta el resultado en tu actividad de Mercado Pago. El taller registra el abono cuando recibe la confirmación.</p>
    <Link href="/">Volver al muestrario</Link>
  </section></main>;
}
