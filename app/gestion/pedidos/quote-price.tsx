'use client';

import { useState } from 'react';
import { SaveButton } from './save-button';
import { formatClp } from '../../lamparas';
import { confirmOrder } from './actions';

export function QuotePrice({
  id,
  suggestedShipping, depositOnItem, catalogPrice
}: {
  id: string;
  suggestedShipping?: number;
  depositOnItem: boolean;
  catalogPrice?: number;
}) {
  const hasPrice = Number.isInteger(catalogPrice) && Number(catalogPrice) > 0;
  const [item, setItem] = useState(hasPrice ? String(catalogPrice) : '');
  const [shipping, setShipping] = useState(suggestedShipping?.toString() ?? '');
  const [editing, setEditing] = useState(!hasPrice);
  const validPesos = (value: string, min: number) =>
    /^\d{1,9}$/.test(value) &&
    Number(value) >= min &&
    Number(value) <= 100000000;
  const total =
    validPesos(item, 1) && validPesos(shipping, 0)
      ? Number(item) + Number(shipping)
      : null;

  return (
    <form className="quote-form workshop-price" action={confirmOrder}>
      <input type="hidden" name="id" value={id} />
      {editing ? (
        <label>
          Lámpara (CLP)
          <input
            type="number"
            inputMode="numeric"
            name="item"
            min={1}
            max={100000000}
            value={item}
            onChange={(e) => setItem(e.target.value)}
            required
          />
        </label>
      ) : (
        <div className="price-line">
          <span>
            Precio del modelo<strong>{formatClp.format(Number(item))}</strong>
          </span>
          <input type="hidden" name="item" value={item} />
          <button
            className="link-btn"
            type="button"
            onClick={() => setEditing(true)}
          >
            Editar precio
          </button>
        </div>
      )}
      <label>
        Despacho (CLP)
        <input
          type="number"
          inputMode="numeric"
          name="shipping"
          min={0}
          max={100000000}
          placeholder="0 si retira en el taller"
          value={shipping}
          onChange={(e) => setShipping(e.target.value)}
          required
        />
      </label>
      <dl className="price-review" aria-live="polite">
        <dt>Total del pedido</dt>
        <dd>{total === null ? 'Por confirmar' : formatClp.format(total)}</dd>
        <dt>Abono del 50 %</dt>
        <dd>
          {total === null
            ? 'Por confirmar'
            : formatClp.format(Math.ceil((depositOnItem ? Number(item) : total) / 2))}
        </dd>
      </dl>
      <SaveButton className="btn quote-button">Confirmar total</SaveButton>
    </form>
  );
}
