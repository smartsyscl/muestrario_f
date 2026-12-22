'use client';

import { type FormEvent, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { communesFor, deliveryFee, regions } from './delivery';
import { formatClp, variants } from './lamparas';
import ActionFeedback from './action-feedback';
import { normalizeChileanMobile } from './chilean-mobile';
import { readCart, saveCart, type CartProduct } from './cart';
import LampThumb from './lamp-thumb';

export default function CheckoutForm({ paymentsEnabled, sandbox, shippingAvailable, variantId, tones, products }: {
  paymentsEnabled: boolean;
  sandbox: boolean;
  shippingAvailable: boolean;
  variantId: string;
  tones: { codigo: string; nombre: string; hex: string }[];
  products?: CartProduct[];
}) {
  const [method, setMethod] = useState('pickup');
  const [region, setRegion] = useState('');
  const fee = method === 'pickup' ? 0 : deliveryFee;
  const [showDetails, setShowDetails] = useState(false);
  const [busy, setBusy] = useState(false);
  const [paymentStarting, setPaymentStarting] = useState(false);
  const [error, setError] = useState('');
  const [phoneError, setPhoneError] = useState(false);
  const phoneInput = useRef<HTMLInputElement>(null);
  const paymentForm = useRef<HTMLFormElement>(null);
  const autoPay = useRef(false);
  const [payOrder,setPayOrder] = useState('');
  const [customReceipt, setCustomReceipt] = useState(false);
  const [orderId, setOrderId] = useState('');
  useEffect(() => {
    const restorePaymentButton = () => setPaymentStarting(false);
    window.addEventListener('pageshow', restorePaymentButton);
    return () => window.removeEventListener('pageshow', restorePaymentButton);
  }, []);
  useEffect(() => {
    if (payOrder && autoPay.current && paymentForm.current) {
      autoPay.current = false;
      paymentForm.current.requestSubmit();
    }
  }, [payOrder]);
  const [copyStatus, setCopyStatus] = useState('');
  const confirmationTitle = useRef<HTMLHeadingElement>(null);
  const catalogReturn = products ? '/muestrario?carrito=1' : '/muestrario?' + new URLSearchParams({ modelo: variantId, tonos: tones.map(t => t.codigo).join(',') });
  const variant = variants.find(item => item.id === variantId);
  const itemPrice = products ? products.reduce((sum, item) => sum + item.variant.price, 0) : (variant?.price ?? 0);
  useEffect(() => {
    if (orderId) confirmationTitle.current?.focus();
  }, [orderId]);
  const attempt = useRef<{ payload: string; key: string } | null>(null);
  const pending = useRef(false);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || !tones.length || !variantId) return;
    const data = new FormData(event.currentTarget);
    const phone = normalizeChileanMobile(String(data.get('phone') ?? ''));
    if (!phone) {
      setPhoneError(true);
      phoneInput.current?.focus();
      return;
    }
    const payload = JSON.stringify({
      name: String(data.get('name')).trim(),
      email: String(data.get('email')).trim(),
      phone,
      ...(data.get("instagram") ? { instagram: data.get("instagram") } : {}),
      delivery: method === 'pickup' ? { method } : { method, region: data.get('region'), commune: data.get('commune'), address: data.get('address') },
      variantId,
      codes: tones.map(tone => tone.codigo),
      ...(products ? { items: products.map(item => ({ variantId: item.variant.id, codes: item.tones.map(t => t.codigo) })) } : {}),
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
      if (response.ok && typeof result.orderId === 'string') {
        if (products) {
          const current = readCart();
          const selected = products.map(item => ({ variantId: item.variant.id, codes: item.tones.map(t => t.codigo) }));
          if (JSON.stringify(current.map(({ variantId, codes }) => ({ variantId, codes }))) === JSON.stringify(selected)) saveCart([]);
        }
        autoPay.current = result.checkout === true;
        setPayOrder(result.checkout ? result.orderId : '');
        setCustomReceipt(variantId === 'custom');
        setOrderId(result.reference ?? result.orderId);
      }
      else setError(result.error ?? 'No pudimos guardar tu solicitud. Intenta nuevamente.');
    } catch {
      setError('No pudimos confirmar el envío. Intenta nuevamente.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(orderId);
      setCopyStatus('Número copiado.');
    } catch {
      setCopyStatus('Selecciona el número para copiarlo manualmente.');
    }
  }

  return (
    <main className="checkout-page" aria-labelledby="quote-title">
      <Link href="/muestrario" className="checkout-brand" aria-label="F de Francisca, inicio">
        <img src="/img/logo_f.png" alt="" />
        <span>F de Francisca</span>
      </Link>
      {orderId ? (
        <section className="quote-confirmation">
          <div className="quote-confirmation-heading">
            <span className="quote-confirmation-mark" aria-hidden="true">✓</span>
            <div>
              <p className="quote-confirmation-kicker">Solicitud guardada</p>
              <h2 ref={confirmationTitle} id="quote-title" tabIndex={-1}>{customReceipt ? 'Cotización recibida' : 'Pedido recibido'}</h2>
            </div>
          </div>
          <p className="quote-confirmation-copy">{payOrder
            ? 'Tu selección está guardada. Continúa a Mercado Pago para confirmar el abono.'
            : 'El taller revisará tu solicitud y te contactará para coordinar el abono.'}</p>
          <div className="quote-ticket">
            <div className="quote-swatches" aria-hidden="true">
              {tones.map(tone => <span key={tone.codigo} style={{ backgroundColor: tone.hex }} />)}
            </div>
            <div className="quote-ticket-meta">
              <div><p>{variant?.name ?? 'Lámpara a medida'}</p><strong className="quote-reference">{orderId}</strong></div>
              <button type="button" className="btn quote-copy" onClick={copyReference}>Copiar folio</button>
            </div>
            <p className="quote-copy-status" role="status">{copyStatus}</p>
          </div>
          {payOrder && <form ref={paymentForm} action="/api/mercadopago/checkout" method="post" onSubmit={() => setPaymentStarting(true)}>
            <input type="hidden" name="order" value={payOrder} />
            <input type="hidden" name="key" value={attempt.current?.key} />
            <button className="btn quote-button" disabled={paymentStarting} aria-busy={paymentStarting}>
              {paymentStarting && <ActionFeedback state="loading" />}
              {paymentStarting ? 'Abriendo Mercado Pago…' : `Pagar abono en Mercado Pago${sandbox ? ' · Prueba' : ''}`}
            </button>
          </form>}
          <div>
            <Link className={payOrder ? 'btn quote-return' : 'btn quote-button'} href={catalogReturn}>Volver a la lámpara</Link>
          </div>
        </section>
      ) : (
          <section className="quote-content">
            <header className="quote-heading">
                <Link className="checkout-back" href={catalogReturn}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg>{products ? 'Carrito' : 'Lámpara'}</Link>
                <h1 id="quote-title">{variant ? 'Finalizar pedido' : 'Solicitar cotización'}</h1>
            </header>
            <div className="quote-layout">
              {products ? <section className="quote-summary" aria-labelledby="cart-summary-title">
                <p className="checkout-eyebrow">Tu selección</p>
                <h2 id="cart-summary-title">{products.length} {products.length === 1 ? 'lámpara' : 'lámparas'}</h2>
                <ul className="checkout-products">{products.map((item, index) => <li key={index}>
                  <LampThumb model={item.variant.modelId} tones={item.tones} />
                  <strong>{item.variant.name} · {formatClp.format(item.variant.price)}</strong>
                  <p>{item.variant.modelName} · {item.variant.size}</p>
                  <p>{item.tones.map(t => t.nombre).join(', ')}</p>
                </li>)}</ul>
                <div className="checkout-deposit"><span>Abono estimado · 50 %</span><strong>{formatClp.format(Math.ceil(itemPrice / 2))}</strong></div>
                <div className="quote-total"><span>Subtotal lámparas</span><strong>{formatClp.format(itemPrice)}</strong></div>
                <div className="quote-total"><span>{method === 'pickup' ? 'Retiro en el taller' : 'Despacho'}</span><strong>{formatClp.format(fee)}</strong></div>
                <div className="quote-total"><span>Total estimado</span><strong>{formatClp.format(itemPrice + fee)}</strong></div>
              </section> : <section className="quote-summary" aria-labelledby="quote-summary-title">
                <p className="checkout-eyebrow">Tu selección</p>
                <div className="quote-swatches" aria-hidden="true">
                  {tones.map(tone => <span key={tone.codigo} style={{ backgroundColor: tone.hex }} />)}
                </div>
                <h3 id="quote-summary-title" className="quote-model">{variant?.name ?? 'Lámpara a medida'}</h3>
                {variant && <p>{variant.modelName}</p>}
                <div className="checkout-deposit">
                  <span>{variant ? 'Abono estimado · 50 %' : 'Precio y abono'}</span>
                  <strong>{variant ? formatClp.format(Math.ceil(variant.price / 2)) : 'Por cotizar'}</strong>
                </div>
                <button type="button" className="checkout-toggle" aria-expanded={showDetails}
                  aria-controls="checkout-details" onClick={() => setShowDetails(!showDetails)}>
                  {showDetails ? 'Ocultar detalle' : 'Ver detalle del pedido'}
                  <span aria-hidden="true">{showDetails ? '−' : '+'}</span>
                </button>
                <div id="checkout-details" className="checkout-details" data-open={showDetails}>
                  {variant && <p>{variant.size}</p>}
                  <ul className="quote-tone-list" aria-label="Tonos Cotton seleccionados">
                    {tones.map(tone => <li key={tone.codigo}>{tone.nombre} <span>#{tone.codigo}</span></li>)}
                  </ul>
                  {variant && <div className="quote-total"><span>Lámpara</span><strong>{formatClp.format(variant.price)}</strong></div>}
                  <div className="quote-total"><span>{method === 'pickup' ? 'Retiro en el taller' : sandbox ? 'Despacho de prueba' : 'Despacho'}</span><strong>{formatClp.format(fee)}</strong></div>
                  {variant && <div className="quote-total"><span>Total estimado</span><strong>{formatClp.format(variant.price + fee)}</strong></div>}
                </div>
              </section>}
              <form className="quote-form" onSubmit={send}>
                <div className="checkout-form-heading">
                  <h3>Datos de contacto</h3>
                  <p>Usaremos estos datos para coordinar tu pedido.</p>
                </div>
                {variantId === 'custom' && (
                  <label>Modelo y medidas aproximadas
                    <textarea name="size" maxLength={300} required />
                  </label>
                )}
                <label>Nombre<input name="name" autoComplete="name" maxLength={100} required /></label>
                <label>Instagram (opcional)<input name="instagram" placeholder="@usuario" maxLength={31} pattern="@?[A-Za-z0-9._]{1,30}" autoCapitalize="none" /></label>
                <label>Correo electrónico<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
                <div>
                  <label htmlFor="quote-phone">Celular</label>
                  <input ref={phoneInput} id="quote-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel"
                    placeholder="Ej. +56 9 1234 5678" maxLength={25} aria-describedby="quote-phone-help"
                    aria-invalid={phoneError || undefined} required onChange={() => setPhoneError(false)}
                    onBlur={e => { if (e.target.value.trim()) setPhoneError(!normalizeChileanMobile(e.target.value)); }} />
                  <p id="quote-phone-help" className={phoneError ? 'quote-phone-error' : undefined} role={phoneError ? 'alert' : undefined}>
                    {phoneError ? 'Ingresa un celular chileno válido, por ejemplo +56 9 1234 5678.' : 'Puedes escribirlo con o sin +56.'}
                  </p>
                </div>
                <fieldset className="checkout-delivery">
                  <legend>Entrega</legend>
                  {(['pickup', 'shipping'] as const).filter(value => value === 'pickup' || shippingAvailable).map(value => (
                    <label key={value}>
                      <input type="radio" name="deliveryMethod" value={value} checked={method === value} onChange={() => setMethod(value)} />
                      <span>{value === 'pickup' ? 'Retiro en taller' : 'Envío a domicilio'}<strong>{value === 'pickup' ? 'Gratis' : formatClp.format(deliveryFee)}</strong></span>
                    </label>
                  ))}
                </fieldset>
                {method === 'shipping' && <>
                  <p>{sandbox ? 'Tarifa de prueba para todo Chile.' : 'El despacho se suma al saldo final.'}{sandbox && ' El despacho se suma al saldo final.'}</p>
                  <label>Región<select name="region" required value={region} onChange={e => setRegion(e.target.value)}><option value="">Selecciona tu región</option>{regions.map(r => <option key={r}>{r}</option>)}</select></label>
                  <label>Comuna<select key={region} name="commune" required disabled={!region} defaultValue="">
                    <option value="">{region ? 'Selecciona tu comuna' : 'Selecciona primero tu región'}</option>
                    {communesFor(region).map(name => <option key={name}>{name}</option>)}
                  </select></label>
                  <label>Dirección de entrega<input name="address" autoComplete="street-address" placeholder="Calle, número y departamento o casa" required maxLength={250} /></label>
                </>}
                {variant && <div className="checkout-balance" aria-live="polite">
                  <span>Saldo final con entrega</span><strong>{formatClp.format(Math.floor(itemPrice / 2) + fee)}</strong>
                </div>}
                <p className="quote-note">{variant ? (paymentsEnabled ? 'Al continuar, guardaremos tu pedido y abriremos Mercado Pago' + (sandbox ? ' en modo de prueba.' : ' para pagar el abono.') : 'El pago en línea está deshabilitado en este despliegue. El taller te contactará para coordinar el abono.') : 'Revisaremos las medidas y te enviaremos el precio y el abono antes de fabricar.'}</p>
                {error && <p className="quote-error" role="alert">{error}</p>}
                <button type="submit" className="btn quote-button" disabled={busy} aria-busy={busy}>
                  {busy && <ActionFeedback state="loading" />}
                  {busy ? 'Guardando…' : variant ? (paymentsEnabled ? 'Continuar al pago del abono' : 'Enviar pedido') : 'Solicitar cotización'}
                </button>
              </form>
            </div>
          </section>
      )}
    </main>
  );
}
