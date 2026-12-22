import { randomUUID } from 'node:crypto';
import { database } from '../../db';
import { customerDeliveryEnabled } from '../../email-policy';
import { writeCustomerEmail, updateWorkshopNotifications } from './communication-actions';

export function CustomerCommunication({ id, email }: { id: string; email: string | null }) {
  return <section className="management-card communication-card" aria-labelledby="communication-title">
    <h2 id="communication-title">Comunicación con el cliente</h2>
    <details className="communication-compose">
      <summary>
        <span className="compose-icon" aria-hidden="true"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 8 8 6 8-6" /></svg></span>
        <span><strong>Escribir al cliente</strong><small>Enviar un mensaje sobre este pedido</small></span>
        <svg className="compose-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </summary>
      <form action={writeCustomerEmail} className="quote-form compose-form">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="key" value={randomUUID()} />
        <input type="hidden" name="recipient" value={email ?? ''} />
        <label>Asunto<input name="subject" maxLength={120} required /></label>
        <label>Mensaje<textarea name="body" rows={5} maxLength={4000} required /></label>
        <p className="compose-recipient"><small>Destinatario</small><strong>{email ?? 'Guarda primero el correo del cliente.'}</strong></p>
        {!customerDeliveryEnabled() && <p className="compose-hint">Preview limita los envíos según su configuración de pruebas.</p>}
        <button className="btn" type="submit" disabled={!email}>Enviar mensaje</button>
      </form>
    </details>
  </section>;
}

export async function WorkshopNotifications() {
  let settings: { enabled: boolean; recipient: string | null } | undefined;
  try {
    const result = await database().query<{ enabled: boolean; recipient: string | null }>(
      'SELECT enabled,recipient FROM public.workshop_notification_settings WHERE singleton');
    settings = result.rows[0];
  } catch { return null; }
  if (!settings) return null;
  return <details className="analytics-card workshop-notifications">
    <summary>Avisos de nuevos pedidos · {settings.enabled ? 'Activos' : 'Desactivados'}</summary>
    <form action={updateWorkshopNotifications} className="quote-form">
      <label>Correo del taller<input type="email" name="email" defaultValue={settings.recipient ?? ''} placeholder="pedidos@fdefrancisca.cl" maxLength={254} /></label>
      <label className="notification-toggle"><input type="checkbox" name="enabled" defaultChecked={settings.enabled} /> <span>Avisar cuando ingrese un pedido web</span></label>
      {!customerDeliveryEnabled() && <p>Preview limita los avisos según su configuración de pruebas.</p>}
      <button className="btn" type="submit">Guardar avisos</button>
    </form>
  </details>;
}
