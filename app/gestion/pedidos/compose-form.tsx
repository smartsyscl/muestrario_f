'use client';

import { useActionState, useState } from 'react';
import { writeCustomerEmail } from './communication-actions';

export default function ComposeForm({ id, email, initialKey, preview }: {
  id: string; email: string | null; initialKey: string; preview: boolean;
}) {
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [key, setKey] = useState(initialKey);
  const [status, action, pending] = useActionState(async (previous: 'idle' | 'queued' | 'error', form: FormData) => {
    const result = await writeCustomerEmail(previous, form);
    if (result === 'queued') { setSubject(''); setBody(''); setKey(crypto.randomUUID()); }
    return result;
  }, 'idle');
  const done = status === 'queued' && !subject && !body;
  return <form action={action} className="quote-form compose-form">
    <input type="hidden" name="id" value={id} />
    <input type="hidden" name="key" value={key} />
    <input type="hidden" name="recipient" value={email ?? ''} />
    <label>Asunto<input name="subject" maxLength={120} required value={subject} onChange={e => setSubject(e.target.value)} /></label>
    <label>Mensaje<textarea name="body" rows={5} maxLength={4000} required value={body} onChange={e => setBody(e.target.value)} /></label>
    <p className="compose-recipient"><small>Destinatario</small><strong>{email ?? 'Guarda primero el correo del cliente.'}</strong></p>
    {preview && <p className="compose-hint">Preview limita los envíos según su configuración de pruebas.</p>}
    <button className="btn compose-submit" type="submit" disabled={!email || pending || done}>
      <span className={'compose-submit-icon ' + (pending ? 'is-loading' : done ? 'is-done' : '')} aria-hidden="true">
        {done && !pending && <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="m5 12 4 4 10-10" /></svg>}
      </span>
      <span>{pending ? 'Procesando…' : done ? 'En cola' : 'Enviar mensaje'}</span>
    </button>
    <span className="compose-feedback" role="status">{done ? 'Mensaje agregado a la cola de envío.' : status === 'error' ? 'No se pudo agregar. Revisa los datos e intenta nuevamente.' : ''}</span>
  </form>;
}
