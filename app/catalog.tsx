'use client';

import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { formatClp, models, variants } from './lamparas';
import styles from './model-picker.module.css';
import CartDrawer from './cart-drawer';
import { CART_LIMIT, readCart, saveCart, type CartEntry } from './cart';

type Tone = {
  codigo: string;
  nombre: string;
  linea: string;
  gama: string;
  hex: string;
  disponible: boolean;
  etiqueta: string;
};

const maxTones = 12;
const storageKey = 'muestrario-cotton-tones';
const mobileQuery = '(max-width: 740px)';
const pattern = 'Franjas verticales';

function toneLabel(tone: Tone) {
  return `${tone.nombre} (${tone.codigo})`;
}

function normalize(value: string) {
  return value.trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

function shadeColor(tones: Tone[]) {
  if (tones.length < 2) return tones[0]?.hex;
  const bands = tones.map((tone, index) =>
    `${tone.hex} ${index * 100 / tones.length}% ${(index + 1) * 100 / tones.length}%`);
  return `linear-gradient(to right, ${bands.join(', ')})`;
}

function ModelPicker({ variantId, setVariant }: {
  variantId: string;
  setVariant: (id: string) => void;
}) {
  const disclosure = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const selected = variants.find(item => item.id === variantId);

  function choose(id: string) {
    setVariant(id);
    if (disclosure.current) disclosure.current.open = false;
    trigger.current?.focus();
  }

  return (
    <details className={styles.picker} ref={disclosure}>
      <summary ref={trigger}>
        <span>
          <small>Modelo y tamaño</small>
          <strong>{selected ? selected.name : variantId === 'custom' ? 'Otro tamaño' : 'Elige una lámpara'}</strong>
          {selected && <span className={styles.size}>{selected.modelName} · {selected.size}</span>}
        </span>
        <i aria-hidden="true" className={styles.chevron} />
      </summary>
      <div className={styles.menu}>
        {models.map(model => (
          <fieldset key={model.id}>
            <legend>{model.id === 'techo' ? 'Pantallas de techo' : model.name}</legend>
            <div className={styles.options}>
              {model.variants.map(item => (
                <button key={item.id} type="button" aria-pressed={variantId === item.id}
                  onClick={() => choose(item.id)}>
                  <strong>{item.name}</strong>
                  <span>{item.size}</span>
                </button>
              ))}
            </div>
          </fieldset>
        ))}
        <div className={styles.actions}>
          <button type="button" aria-pressed={variantId === 'custom'} onClick={() => choose('custom')}>
            Cotizar otro tamaño
          </button>
          {variantId && <button type="button" onClick={() => choose('')}>Quitar modelo</button>}
        </div>
      </div>
    </details>
  );
}

function Studio({ tones, mobile = false, remove, variantId, setVariant, quote, editing, cancelEdit }: {
  tones: Tone[];
  mobile?: boolean;
  remove: (tone: Tone) => void;
  variantId: string;
  setVariant: (value: string) => void;
  quote: () => void;
  editing: boolean;
  cancelEdit: () => void;
}) {
  const headingId = mobile ? 'simulacion-movil' : 'simulacion';
  const variant = variants.find(item => item.id === variantId);
  return (
    <section className="studio" aria-labelledby={headingId}>
      <figure className="lamp-preview">
        <h2 id={headingId} tabIndex={-1}>Personaliza tu lámpara</h2>
        <ModelPicker variantId={variantId} setVariant={setVariant} />
        {variant && (
          <div className="lamp-price">
            <p>Precio de referencia</p>
            <strong className="lamp-price-amount">{formatClp.format(variant.price)} <small>CLP</small></strong>
            <p>Abono estimado (50 %) <strong>{formatClp.format(Math.ceil(variant.price / 2))}</strong></p>
            <small>Retiro en el taller o envío a todo Chile. El despacho se suma al saldo final.</small>
          </div>
        )}
        <div className="lamp-stage" aria-hidden="true">
          <div className={`lamp ${variant ? `lamp--${variant.modelId}` : ''}`}>
            <div key={tones.map(tone => tone.codigo).join('-')} className="lamp-shade shade-arrival"
              style={{ '--shade': shadeColor(tones) } as CSSProperties} />
            <div className="lamp-stem" />
            <div className="lamp-base" />
          </div>
        </div>
        <p className="preview-description">
          {tones.length ? `${pattern} · ${tones.map(toneLabel).join(' · ')}` : 'Selecciona un tono para ver la lámpara.'}
        </p>
        <figcaption>Los colores pueden diferir del hilo físico y variar según la pantalla.</figcaption>
      </figure>
      <div className="studio-controls">
        <h2>Tu selección</h2>
        <p>{tones.length} de {maxTones} tonos seleccionados</p>
        <ul className="selected-chips" aria-label="Tonos seleccionados">
          {tones.map((tone, index) => (
            <li key={tone.codigo}>
              <button type="button" className="mini-chip" aria-label={`Quitar ${toneLabel(tone)}, ${tone.hex}`}
                onClick={event => {
                  const item = event.currentTarget.parentElement;
                  const next = item?.parentElement?.children[index + 1] ?? item?.previousElementSibling;
                  (next?.querySelector('button') ?? document.getElementById(headingId))?.focus();
                  remove(tone);
                }}>
                <span className="mini-dot" style={{ backgroundColor: tone.hex }} aria-hidden="true" />
                <span>{toneLabel(tone)} · {tone.hex}</span>
                <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="quote-action">
          <button type="button" className="btn quote-button" onClick={quote}
            disabled={!tones.length || !variantId}
            aria-describedby={!tones.length || !variantId ? headingId + '-requisitos' : undefined}>
            {variantId === 'custom' ? 'Solicitar cotización' : editing ? 'Guardar cambios' : 'Agregar al carrito'}
          </button>
          {editing && <button type="button" className="link-btn" onClick={cancelEdit}>Cancelar edición</button>}
          {(!tones.length || !variantId) && (
            <p id={headingId + '-requisitos'}>
              {!tones.length && !variantId ? 'Elige un modelo y al menos un tono para continuar.'
                : !variantId ? 'Elige un modelo para continuar.' : 'Elige al menos un tono para continuar.'}
            </p>
          )}
        </div>
        <a className="jump-link desktop-catalog-link" href="#searchInput">Volver al catálogo</a>
      </div>
    </section>
  );
}

export default function Catalog({ colors }: { colors: Tone[] }) {
  const [codes, setCodes] = useState<string[]>([]);
  const [variantId, setVariant] = useState('');
  const [family, setFamily] = useState('Todos');
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState({ text: '', visible: false });
  const [previewOpen, setPreviewOpen] = useState(false);
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const previewButton = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const tones = codes.flatMap(code => colors.find(tone => tone.codigo === code) ?? []);
  const families = ['Todos', ...new Set(colors.map(tone => tone.gama))];
  const search = normalize(query);
  const results = colors.filter(tone =>
    (family === 'Todos' || tone.gama === family) &&
    [tone.nombre, tone.codigo, tone.gama].some(value => normalize(value).includes(search))
  );

  useEffect(() => {
    try {
      const savedCart = readCart();
      setCart(savedCart);
      if (new URLSearchParams(window.location.search).get('carrito') === '1') setCartOpen(true);
      const editId = new URLSearchParams(window.location.search).get('editar');
      const entry = savedCart.find(item => item.id === editId);
      if (entry) {
        setEditing(entry.id);
        setVariant(entry.variantId);
        setCodes(entry.codes);
        if (matchMedia(mobileQuery).matches) {
          setPreviewOpen(true);
          dialog.current?.showModal();
        }
        return;
      }
      const selectedModel = new URLSearchParams(window.location.search).get('modelo');
      if (selectedModel && (selectedModel === 'custom' || variants.some(item => item.id === selectedModel))) setVariant(selectedModel);
      const selectedTones = new URLSearchParams(window.location.search).get('tonos');
      if (selectedTones !== null) {
        const available = new Set(colors.filter(tone => tone.disponible).map(tone => tone.codigo));
        setCodes([...new Set(selectedTones.split(',').filter(code => available.has(code)))].slice(0, maxTones));
        return;
      }
      const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
      if (Array.isArray(saved)) {
        const available = new Set(colors.filter(tone => tone.disponible).map(tone => tone.codigo));
        setCodes([...new Set(saved.filter((code): code is string => typeof code === 'string' && available.has(code)))].slice(0, maxTones));
      }
    } catch {
      // An invalid or unavailable local store does not block selection.
    }
  }, [colors]);

  useEffect(() => {
    const restoreCart = () => setCart(readCart());
    window.addEventListener('pageshow', restoreCart);
    return () => window.removeEventListener('pageshow', restoreCart);
  }, []);

  useEffect(() => {
    const media = matchMedia(mobileQuery);
    const closeOnDesktop = () => {
      if (!media.matches && dialog.current?.open) dialog.current.close();
    };
    media.addEventListener('change', closeOnDesktop);
    return () => {
      media.removeEventListener('change', closeOnDesktop);
      clearTimeout(toastTimer.current);
    };
  }, []);

  function announce(text: string) {
    clearTimeout(toastTimer.current);
    setNotice({ text, visible: true });
    toastTimer.current = setTimeout(() => setNotice(current => ({ ...current, visible: false })), 3600);
  }

  function saveSelection(next: string[]) {
    setCodes(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Keep the selection in memory when local storage is unavailable.
    }
  }

  function toggleTone(tone: Tone) {
    const removing = codes.includes(tone.codigo);
    if (!removing && codes.length === maxTones) {
      announce('Alcanzaste el máximo de 12 tonos. Quita uno para elegir otro.');
      return;
    }
    const next = removing ? codes.filter(code => code !== tone.codigo) : [...codes, tone.codigo];
    const transitions = document as Document & { startViewTransition?: (update: () => void) => unknown };
    if (transitions.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      transitions.startViewTransition(() => flushSync(() => saveSelection(next)));
    } else saveSelection(next);
    announce(`${tone.nombre} ${removing ? 'quitado' : 'agregado'}. ${next.length} de ${maxTones} tonos.`);
  }

  const quote = () => {
    if (editing && variantId === 'custom') { announce('Las cotizaciones especiales se solicitan por separado.'); return; }
    if (variantId !== 'custom') {
      if (!editing && cart.length >= CART_LIMIT) { announce('El carrito admite hasta 10 lámparas.'); return; }
      const entry = { id: editing ?? crypto.randomUUID(), variantId, codes: [...codes] };
      const next = editing ? cart.map(item => item.id === editing ? entry : item) : [...cart, entry];
      setCart(next);
      saveCart(next);
      setEditing(null);
      if (editing) window.history.replaceState(null, '', '/');
      if (dialog.current?.open) dialog.current.close();
      setCartOpen(true);
      return;
    }
    const params = new URLSearchParams({ modelo: variantId, tonos: codes.join(',') });
    window.location.assign('/checkout?' + params.toString());
  };
  function changeCart(next: CartEntry[]) { setCart(next); saveCart(next); }
  const studioProps = { tones, remove: toggleTone, variantId, setVariant, quote, editing: !!editing,
    cancelEdit: () => { setEditing(null); window.history.replaceState(null, '', '/'); } };
  const toast = <p className={notice.visible ? 'toast show' : 'toast'} role="status" aria-atomic="true">{notice.text}</p>;

  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <div className="brand">
            <div className="brand-monogram" aria-hidden="true"><img src="/img/logo_f.png" alt="" /></div>
            <span className="brand-kicker">F de Francisca</span>
          </div>
          <button className="cart-trigger" type="button" aria-haspopup="dialog" onClick={() => setCartOpen(true)}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 4h2l2.5 11h11l2-8H6" /><circle cx="9" cy="19" r="1.5" /><circle cx="18" cy="19" r="1.5" />
            </svg>
            Carrito <span>{cart.length}</span>
          </button>
          <button ref={previewButton} className="preview-button" type="button" aria-haspopup="dialog"
            aria-label={`Ver lámpara, ${tones.length} de ${maxTones} tonos seleccionados`}
            aria-controls="previewDialog" onClick={() => {
              if (dialog.current && !dialog.current.open) {
                setPreviewOpen(true);
                dialog.current.showModal();
                dialog.current.scrollTop = 0;
              }
            }}>
            <span className="preview-label">
              Ver lámpara
              {tones.length > 0 && <span className="preview-stripe" aria-hidden="true" style={{ background: shadeColor(tones) }} />}
            </span>
            <span id="selectionBadge">{codes.length}/{maxTones}</span>
          </button>
        </div>
      </header>

      <main className="container">
        <div className="workspace-layout">
          <section className="catalog" aria-labelledby="catalog-title">
            <h1 id="catalog-title">Carta de Colores · Cotton</h1>
            <p className="catalog-intro">Elige hasta 12 tonos Cotton y pruébalos en la lámpara.</p>
            <section className="controls" aria-label="Filtros de color">
              <div className="search-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input ref={searchInput} type="search" id="searchInput" aria-label="Buscar por nombre o código"
                  placeholder="Buscar por nombre o código" autoComplete="off" value={query}
                  onChange={event => setQuery(event.target.value)} />
              </div>
              <div className="filter-pills" role="group" aria-label="Familias de color">
                {families.map(name => (
                  <button type="button" key={name} className="filter-btn" aria-pressed={name === family}
                    onClick={() => setFamily(name)}>{name}</button>
                ))}
              </div>
            </section>

            <div className="results-meta">
              <span role="status">{results.length ? `${results.length} de ${colors.length} tonos`
                : 'No hay coincidencias. Prueba otro nombre, código o familia.'}</span>
              {codes.length > 0 && (
                <button type="button" className="link-btn" onClick={() => {
                  saveSelection([]);
                  searchInput.current?.focus();
                  announce('Selección limpia. 0 de 12 tonos.');
                }}>Limpiar selección</button>
              )}
            </div>

            <section className="swatch-grid" aria-label="Tonos Cotton">
              {results.map(tone => (
                <button type="button" key={tone.codigo} className="swatch-card" disabled={!tone.disponible}
                  aria-pressed={tone.disponible ? codes.includes(tone.codigo) : undefined}
                  style={{ '--tone': tone.hex } as CSSProperties} onClick={() => toggleTone(tone)}>
                  <span className="card-tone" aria-hidden="true">
                    <svg viewBox="0 0 120 56" fill="none" aria-hidden="true">
                      <rect x="6" y="7" width="108" height="42" rx="21" fill={tone.hex} stroke="rgba(0,0,0,0.22)" strokeWidth="2" />
                      <path d="M24 9C29 21 29 35 24 47M36 7C41 20 41 36 36 49M84 7C79 20 79 36 84 49M96 9C91 21 91 35 96 47"
                        stroke="rgba(0,0,0,0.18)" strokeWidth="1.6" />
                      <rect x="43" y="6" width="34" height="44" rx="3" fill="#171614" />
                      <rect x="47" y="24" width="26" height="6" rx="2" fill="#d9b25f" />
                    </svg>
                  </span>
                  <span className="card-info">
                    <strong>{tone.nombre}</strong>
                    <span className="card-detail">#{tone.codigo} · {tone.hex}</span>
                    {(!tone.disponible || tone.etiqueta) && (
                      <span className="card-status">{tone.disponible ? tone.etiqueta : 'Agotado'}</span>
                    )}
                  </span>
                  <span className="card-indicator" aria-hidden="true">{codes.includes(tone.codigo) ? '✓' : '+'}</span>
                </button>
              ))}
            </section>
          </section>

          <Studio {...studioProps} />
        </div>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <img className="footer-logo" src="/img/logo_f.png" alt="F de Francisca" />
          <div className="footer-meta">
            <a href="https://www.instagram.com/fdefrancisca.cl/" target="_blank" rel="noopener noreferrer">Instagram · @fdefrancisca.cl</a>
            <p>Catálogo de colores por F de Francisca</p>
            <p>© 2027 F de Francisca</p>
          </div>
        </div>
      </footer>

      <dialog ref={dialog} className="preview-dialog" id="previewDialog" aria-labelledby="simulacion-movil"
        onClose={() => {
          setPreviewOpen(false);
          const target = matchMedia(mobileQuery).matches ? previewButton.current : document.getElementById('simulacion');
          target?.focus({ preventScroll: true });
        }}>
        <form method="dialog" className="preview-dialog-actions">
          <button className="btn" autoFocus>Volver a los tonos</button>
        </form>
        {previewOpen && <Studio {...studioProps} mobile />}
        {previewOpen && toast}
      </dialog>
      <CartDrawer open={cartOpen} entries={cart} close={() => setCartOpen(false)}
        remove={id => changeCart(cart.filter(item => item.id !== id))}
        duplicate={id => {
          const item = cart.find(entry => entry.id === id);
          if (item && cart.length < CART_LIMIT) changeCart([...cart, { ...item, id: crypto.randomUUID() }]);
        }}
        edit={id => window.location.assign('/?editar=' + encodeURIComponent(id) + '#simulacion')} />
      {!previewOpen && toast}
    </>
  );
}
