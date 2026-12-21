import { randomUUID } from 'node:crypto';
import { database } from '../../db';
import { customerDeliveryEnabled } from '../../email-policy';
import { updateCustomerEmail, writeCustomerEmail, updateWorkshopNotifications } from './communication-actions';

export function CustomerCommunication({ id, email }: { id: string; email: string | null }) {
  return <section className="management-card" aria-labelledby="communication-title">
    <h2 id="communication-title">Comunicación con el cliente</h2>
    <form action={updateCustomerEmail} className="quote-form">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="previous" value={email ?? ''} />
      <label>Correo del cliente<input type="email" name="email" defaultValue={email ?? ''} maxLength={254} required /></label>
      <button className="btn" type="submit">Guardar correo</button>
    </form>
    <details>
      <summary>Escribir al cliente</summary>
      <form action={writeCustomerEmail} className="quote-form">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="key" value={randomUUID()} />
        <input type="hidden" name="recipient" value={email ?? ''} />
        <label>Asunto<input name="subject" maxLength={120} required /></label>
        <label>Mensaje<textarea name="body" rows={5} maxLength={4000} required /></label>
        <p>{email ? 'Destinatario: ' + email : 'Guarda primero el correo del cliente.'}</p>
        {!customerDeliveryEnabled() && <p>Preview limita los envíos según su configuración de pruebas.</p>}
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
