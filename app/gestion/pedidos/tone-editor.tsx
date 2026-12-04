'use client';

import { useId, useState } from 'react';
import { useFormStatus } from 'react-dom';
import catalog from '../../colores.json';
import { SaveButton } from './save-button';

type Tone = { codigo: string; nombre: string; hex: string };
const available = catalog.colores.filter((tone) => tone.disponible);
const normalize = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();

export function ToneEditor({ initial, embedded = false }: { initial: Tone[]; embedded?: boolean }) {
  const [tones, setTones] = useState(initial);
  const [slot, setSlot] = useState(0);
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState<number | null>(null);
  const [announcement, announce] = useState('');
  const { pending } = useFormStatus();
  const heading = useId();
  const active = tones[slot];
  const term = normalize(query);
  const results = available.filter(
    (t) =>
      normalize(t.nombre).includes(term) ||
      t.codigo.includes(term.replace(/^#/, '') || term)
  );
  const changed =
    tones.map((t) => t.codigo).join(',') !==
    initial.map((t) => t.codigo).join(',');
  const valid =
    tones.length > 0 &&
    tones.every((t) => available.some((option) => option.codigo === t.codigo));

  function choose(tone: Tone) {
    const next = [...tones];
    const previous = next.findIndex((t) => t.codigo === tone.codigo);
    if (previous !== -1 && previous !== slot) {
      if (!active) return;
      next[previous] = active;
    }
    next[slot] = tone;
    setTones(next);
  }

  function remove(index: number) {
    const next = tones.filter((_, i) => i !== index);
    setTones(next);
    setSlot(index < slot ? slot - 1 : Math.min(slot, Math.max(0, next.length - 1)));
    announce('Franja ' + tones[index].nombre + ' eliminada.');
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= tones.length || from === to) return;
    const next = [...tones];
    next.splice(to, 0, ...next.splice(from, 1));
    setTones(next);
    setSlot(to);
    announce(tones[from].nombre + ', posición ' + (to + 1) + ' de ' + tones.length);
  }

  function slotAt(x: number, y: number, button: HTMLButtonElement) {
    const item = document.elementFromPoint(x, y)?.closest('li[data-slot]');
    return item && button.closest('ol') === item.parentElement
      ? Number(item.getAttribute('data-slot')) : null;
  }

  return (
    <div className="tone-editor">
      <input
        type="hidden"
        name="codes"
        value={tones.map((t) => t.codigo).join(',')}
      />
      <fieldset disabled={pending} className="tone-layout">
        <legend className="tone-sr">Editar los tonos del pedido</legend>
        <section className="tone-composition">
          <div className="tone-heading">
            <h3>Franjas de la lámpara</h3>
            <small>{tones.length} / 12</small>
          </div>
          <div className="tone-proof" aria-hidden="true">
            {tones.map((t) => (
              <i key={t.codigo} style={{ backgroundColor: t.hex }} />
            ))}
          </div>
          <p>Toca un color para cambiarlo o arrástralo sobre otro para reordenar.</p>
          <span className="tone-sr" role="status">{announcement}</span>
          <span className="tone-sr" id={heading + "-keys"}>Usa las flechas izquierda y derecha para mover esta franja.</span>
          <ol className="tone-slots">
            {tones.map((t, i) => (
              <li key={t.codigo} data-slot={i} data-target={target === i}>
                <button
                  type="button"
                  aria-pressed={slot === i}
                  aria-describedby={heading + "-keys"}
                  onPointerDown={e => {
                    if (e.isPrimary && e.button === 0) e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onPointerMove={e => {
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      const over = slotAt(e.clientX, e.clientY, e.currentTarget);
                      setTarget(over === i ? null : over);
                    }
                  }}
                  onPointerUp={e => {
                    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                    const over = slotAt(e.clientX, e.clientY, e.currentTarget);
                    if (over !== null) move(i, over);
                    setTarget(null);
                  }}
                  onLostPointerCapture={() => setTarget(null)}
                  onKeyDown={e => {
                    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                      e.preventDefault();
                      move(i, i + (e.key === 'ArrowLeft' ? -1 : 1));
                    }
                  }}
                  onClick={() => setSlot(i)}
                >
                  <span
                    className="tone-chip"
                    style={{ backgroundColor: t.hex }}
                  />
                  <span>
                    {i + 1}. {t.nombre}
                  </span>
                </button>
                <button type="button" className="tone-remove" aria-label={`Quitar franja ${i + 1}: ${t.nombre}`} onClick={() => remove(i)}>×</button>
              </li>
            ))}
          </ol>
          <div className="tone-tools">
            <button
              type="button"
              disabled={tones.length >= 12 || !active}
              onClick={() => setSlot(tones.length)}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>
              Añadir franja
            </button>

          </div>
        </section>
        <section className="tone-catalog" aria-labelledby={heading}>
          <h3 id={heading}>
            {active
              ? 'Color de la franja ' + (slot + 1)
              : 'Color para la nueva franja'}
          </h3>
          <label>
            Buscar tono
            <input
              type="search"
              placeholder="Nombre o código"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.preventDefault();
              }}
            />
          </label>
          <div className="tone-options">
            {results.map((t) => {
              const index = tones.findIndex(
                (current) => current.codigo === t.codigo
              );
              return (
                <button
                  type="button"
                  key={t.codigo}
                  aria-pressed={active?.codigo === t.codigo}
                  disabled={!active && index !== -1}
                  aria-label={
                    t.nombre +
                    ' #' +
                    t.codigo +
                    (index !== -1 && index !== slot && active
                      ? ' · intercambiar con franja ' + (index + 1)
                      : '')
                  }
                  onClick={() => choose(t)}
                >
                  <i style={{ backgroundColor: t.hex }} aria-hidden="true" />
                  <span>
                    <strong>{t.nombre}</strong>
                    <small>
                      #{t.codigo}
                      {index !== -1 && index !== slot && active
                        ? ` · Intercambiar ${index + 1}`
                        : ''}
                    </small>
                  </span>
                  {active?.codigo === t.codigo && <b aria-hidden="true">✓</b>}
                </button>
              );
            })}
          </div>
          {!results.length && (
            <p role="status">Sin coincidencias. Prueba otro nombre o código.</p>
          )}
        </section>
      </fieldset>
      {!embedded && <div className="tone-save">
        <span role="status">
          {!valid
            ? 'Elige entre 1 y 12 tonos disponibles.'
            : changed
              ? 'Cambios pendientes'
              : 'Selección guardada'}
        </span>
        <SaveButton disabled={!valid || !changed} className="btn quote-button">
          Guardar colores sin costo
        </SaveButton>
      </div>}
    </div>
  );
}
