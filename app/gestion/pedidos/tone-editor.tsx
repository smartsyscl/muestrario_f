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

  function remove() {
    const next = tones.filter((_, index) => index !== slot);
    setTones(next);
    setSlot(Math.max(0, Math.min(slot, next.length - 1)));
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
          <p>Elige la franja que quieres cambiar.</p>
          <ol className="tone-slots">
            {tones.map((t, i) => (
              <li key={i}>
                <button
                  type="button"
                  aria-pressed={slot === i}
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
            {active && (
              <button type="button" onClick={remove}>
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7" /></svg>
                Quitar franja {slot + 1}
              </button>
            )}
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
