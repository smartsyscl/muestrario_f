'use client';

import { type FormEvent, type RefObject, useRef, useState } from 'react';
import { formatClp, variants } from './lamparas';

export default function QuoteDialog({ dialog, variantId, codes }: {
  dialog: RefObject<HTMLDialogElement | null>;
  variantId: string;
  codes: string[];
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [orderId, setOrderId] = useState('');
  const attempt = useRef<{ payload: string; key: string } | null>(null);
  const pending = useRef(false);
  const variant = variants.find(item => item.id === variantId);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || !codes.length || !variantId) return;
    const data = new FormData(event.currentTarget);
    const payload = JSON.stringify({
      name: String(data.get('name')).trim(),
      email: String(data.get('email')).trim(),
      phone: `+569${data.get('phone')}`,
      variantId,
      codes,
      ...(variantId === 'custom' ? { requestedSize: String(data.get('size')).trim() } : {})
    });
    if (attempt.current?.payload !== payload) attempt.current = { payload, key: crypto.randomUUID() };

    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/pedidos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': attempt.current.key },
        body: payload
      });
      const result = await response.json();
      if (response.ok && typeof result.orderId === 'string') setOrderId(result.orderId);
      else setError(result.error ?? 'No pudimos guardar tu solicitud. Intenta nuevamente.');
    } catch {
      setError('No pudimos confirmar el envío. Intenta nuevamente.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} className="preview-dialog quote-dialog" aria-labelledby="quote-title">
      <form method="dialog" className="preview-dialog-actions">
        <button className="btn" autoFocus>Volver a la lámpara</button>
      </form>
      <section className="quote-content">
        <h2 id="quote-title">Solicitar cotización</h2>
        {orderId ? (
          <div role="status">
            <p>Guardamos tu solicitud. Te contactaremos para confirmar el precio y la entrega.</p>
            <p>Número de pedido <strong className="quote-reference">{orderId}</strong></p>
            <button type="button" className="btn" onClick={() => setOrderId('')}>Nueva solicitud</button>
          </div>
        ) : (
          <>
            <p>{variant ? `${variant.modelName} · ${variant.name} · ${formatClp.format(variant.price)} CLP de referencia` : 'Otro tamaño'}</p>
            <p>Usaremos tus datos para contactarte por la cotización.</p>
            <form className="quote-form" onSubmit={send}>
              {variantId === 'custom' && (
                <label>Modelo y medidas aproximadas
                  <textarea name="size" maxLength={300} required />
                </label>
              )}
              <label>Nombre<input name="name" autoComplete="name" maxLength={100} required /></label>
              <label>Correo electrónico<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
              <div>
                <label htmlFor="quote-phone">Celular</label>
                <div className="quote-phone"><span aria-hidden="true">+56 9</span>
                  <input id="quote-phone" name="phone" type="tel" inputMode="numeric" autoComplete="tel-local" pattern="[0-9]{8}" aria-describedby="quote-phone-help" required />
                </div>
              </div>
              <p id="quote-phone-help">Escribe los 8 dígitos que siguen al +56 9.</p>
              <button type="submit" className="btn quote-button" disabled={busy}>
                {busy ? 'Guardando…' : 'Enviar solicitud'}
              </button>
            </form>
            {error && <p role="alert">{error}</p>}
          </>
        )}
      </section>
    </dialog>
  );
}
