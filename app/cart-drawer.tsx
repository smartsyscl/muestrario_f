'use client';

import { useEffect, useRef } from 'react';
import { CART_LIMIT, resolveCart, type CartEntry } from './cart';
import { formatClp } from './lamparas';
import LampThumb from './lamp-thumb';

export default function CartDrawer({ open, entries, close, remove, duplicate, edit }: {
  open: boolean; entries: CartEntry[]; close: () => void;
  remove: (id: string) => void; duplicate: (id: string) => void; edit: (id: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const products = resolveCart(entries);
  const subtotal = products?.reduce((sum, item) => sum + item.variant.price, 0) ?? 0;
  const checkout = '/checkout?' + new URLSearchParams({
    items: JSON.stringify(entries.map(({ variantId, codes }) => ({ variantId, codes })))
  });
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    if (!open && dialog.current?.open) dialog.current.close();
  }, [open]);

  return <dialog ref={dialog} className="cart-drawer" aria-labelledby="cart-title" onClose={close}
    onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <div className="cart-drawer-inner">
      <header className="cart-drawer-header">
        <div><p className="checkout-eyebrow">F de Francisca</p><h2 id="cart-title">Tu carrito</h2></div>
        <button className="btn cart-close" type="button" aria-label="Cerrar carrito" onClick={close}>×</button>
      </header>
      {!products ? <p className="cart-empty">Tu carrito está vacío. Personaliza una lámpara para agregarla.</p> :
        <ul className="cart-items">{products.map((product, index) => {
          const entry = entries[index];
          return <li key={entry.id} className="cart-item">
            <LampThumb model={product.variant.modelId} tones={product.tones} />
            <div className="cart-item-info">
              <strong>{product.variant.name}</strong>
              <p>{product.variant.modelName} · {product.variant.size}</p>
              <p>{product.tones.map(t => t.nombre).join(', ')}</p>
              <b>{formatClp.format(product.variant.price)}</b>
              <div className="cart-item-actions">
                <button type="button" onClick={() => edit(entry.id)}>Editar</button>
                <button type="button" disabled={entries.length >= CART_LIMIT} onClick={() => duplicate(entry.id)}>Duplicar</button>
                <button type="button" onClick={() => remove(entry.id)}>Quitar</button>
              </div>
            </div>
          </li>;
        })}</ul>}
      <footer className="cart-drawer-footer">
        {products && <><p><span>Subtotal</span><strong>{formatClp.format(subtotal)}</strong></p>
          <small>El despacho se calcula al finalizar.</small>
          <a className="btn quote-button" href={checkout}>Finalizar compra</a></>}
        <button className="btn cart-continue" type="button" onClick={close}>Seguir personalizando</button>
      </footer>
    </div>
  </dialog>;
}
