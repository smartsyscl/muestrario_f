import { updateClient } from './client-actions';
import LocationFields from './location-fields';

export function ClientSettings({ order }: { order: {
  id: string; revision: number; customer_name: string; customer_email: string | null;
  customer_phone: string | null; instagram: string | null;
  delivery: { method: 'pickup' | 'shipping'; region?: string; commune?: string; address?: string } | null;
} }) {
  const shipping = order.delivery?.method === 'shipping';
  return <details className="client-settings">
    <summary aria-label="Editar datos del cliente" title="Editar datos del cliente">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
      </svg>
    </summary>
    <div className="client-settings-panel">
      <h3>Datos del cliente</h3>
      <form action={updateClient} className="quote-form">
        <input type="hidden" name="id" value={order.id} />
        <input type="hidden" name="revision" value={order.revision} />
        <input type="hidden" name="shipping" value={String(shipping)} />
        <label>Nombre<input name="name" defaultValue={order.customer_name} maxLength={100} required /></label>
        <label>Correo<input name="email" type="email" defaultValue={order.customer_email ?? ''} maxLength={254} required /></label>
        <label>Celular<input name="phone" type="tel" defaultValue={order.customer_phone ?? ''} placeholder="+56912345678" required /></label>
        <label>Instagram<input name="instagram" defaultValue={order.instagram ?? ''} maxLength={31} /></label>
        {shipping && <LocationFields region={order.delivery?.region} commune={order.delivery?.commune} address={order.delivery?.address} />}
        <button className="btn" type="submit">Guardar datos</button>
      </form>
    </div>
  </details>;
}
