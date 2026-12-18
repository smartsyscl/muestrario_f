import Link from 'next/link';
import { database } from '../../db';
import { reviewPaymentAlert } from './actions';

export async function PaymentAlerts() {
  if (process.env.VERCEL_ENV !== 'production') return null;
  const { rows } = await database().query<{
    payment_id: string; status: string; order_id: string; order_number: string;
  }>(`SELECT a.payment_id,a.status,c.order_id,o.order_number
      FROM public.payment_alerts a
      JOIN public.deposit_checkouts c ON c.id=a.checkout_id
      JOIN public.orders o ON o.id=c.order_id
      WHERE a.reviewed_at IS NULL ORDER BY a.observed_at DESC LIMIT 50`);
  if (!rows.length) return null;
  return <section className="analytics-card" role="alert">
    <h2>Pagos que requieren revisión</h2>
    <p>Comprueba el movimiento en Mercado Pago antes de continuar la fabricación.</p>
    {rows.map(row => <div className="analytics-row" key={row.payment_id + row.status}>
      <Link href={'/gestion/pedidos?folio=' + row.order_id}>FF-{row.order_number}</Link>
      <span>{row.status.includes('mediation') ? 'En disputa' : row.status.includes('charged_back') ? 'Contracargo' : 'Reembolso'}</span>
      <form action={reviewPaymentAlert}>
        <input type="hidden" name="payment" value={row.payment_id} />
        <input type="hidden" name="status" value={row.status} />
        <button className="btn">Marcar revisado</button>
      </form>
    </div>)}
  </section>;
}
