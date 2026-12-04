'use client';
import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef } from 'react';
import { models, variants, formatClp } from '../../../lamparas';
import { ToneEditor } from '../tone-editor';

import { createManual } from './action';

type Created = { id: string; folio: string };

export function ManualEntry() {
  const [key,setKey] = useState('');
  const [open,setOpen] = useState(false);
  const [created,setCreated] = useState<Created | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  return <>
    <div className="management-heading"><h2>Pedidos</h2>
      <button className="btn quote-button" ref={trigger} aria-expanded={open} aria-controls="manual-entry" onClick={() => {
        if (!key) setKey(crypto.randomUUID());
        setCreated(null);
        setOpen(!open);
      }}>{open ? 'Ocultar formulario' : 'Crear pedido'}</button>
    </div>
    <div role="status">{created && <p className="manual-receipt">Pedido {created.folio} creado. <Link href={'/gestion/pedidos?folio='+created.id}>Ver detalle</Link></p>}</div>
    <div hidden={!open} id="manual-entry" className="manual-page manual-inline">
      {key && <ManualForm requestKey={key} onCreated={order => {
        setCreated(order);
        setKey('');
        setOpen(false);
        trigger.current?.focus();
        router.refresh();
      }} />}
    </div>
  </>;
}

export function ManualForm({ requestKey, onCreated }: { requestKey: string; onCreated?: (order: Created) => void }) {
  const router = useRouter();
  const [model,setModel] = useState('');
  const [paid,setPaid] = useState(false);
  const [error,setError] = useState('');
  const [pending,startTransition] = useTransition();
  const variant = variants.find(v => v.id === model);
  return <form className="quote-form" onSubmit={event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await createManual(form);
      if (typeof result === 'string') setError(result);
      else if (onCreated) onCreated(result);
      else router.push('/gestion/pedidos?folio='+result.id);
    });
  }}>
    <input type="hidden" name="key" value={requestKey} />
    <section className="management-card"><h2>Cliente</h2>
      <label>Nombre<input name="name" required maxLength={100} /></label>
      <label>Instagram<input name="instagram" required placeholder="@usuario" autoCapitalize="none" /></label>
      <details className="manual-extra"><summary>Agregar correo o celular</summary><label>Correo electrónico (opcional)<input type="email" name="email" /></label>
      <label>Celular (opcional)<input type="tel" name="phone" placeholder="+56912345678" pattern="[+]569[0-9]{8}" /></label></details>
    </section>
    <section className="management-card"><h2>Lámpara</h2>
      <label>Modelo y tamaño<select required name="variant" value={model} onChange={e=>setModel(e.target.value)}>
        <option value="">Elige una lámpara</option>
        {models.map(m=><optgroup key={m.id} label={m.name}>{m.variants.map(v=><option key={v.id} value={v.id}>{v.name} · {v.size}</option>)}</optgroup>)}
        <option value="custom">Otro tamaño</option>
      </select></label>
      {variant && <p>Precio de referencia {formatClp.format(variant.price)}</p>}
      {model==='custom' && <label>Modelo y medidas<textarea required name="size" maxLength={300} /></label>}
      <ToneEditor initial={[]} embedded />
    </section>
    <section className="management-card"><h2>Abono</h2>
      <label className="manual-paid"><input type="checkbox" name="paid" checked={paid} onChange={e=>setPaid(e.target.checked)} /> Ya recibí el abono del 50 %</label>
      {paid && <>
        <label>Precio acordado de la lámpara (CLP)<input key={model} required type="number" min="1" max="100000000" name="item" defaultValue={variant?.price} /></label>
        <label>Despacho (CLP)<input required type="number" min="0" max="100000000" name="shipping" defaultValue="0" /></label>
        <label>Fecha de recepción<input required type="date" name="date" /></label>
        <p>La entrega se agenda 14 días después del abono.</p>
      </>}
    </section>
    {error && <p role="alert">{error}</p>}
    <button className="btn quote-button" disabled={pending}>{pending ? "Guardando…" : "Guardar pedido"}</button>
  </form>;
}
