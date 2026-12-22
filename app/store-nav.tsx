'use client';

import Link from 'next/link';
import type { RefObject } from 'react';
import './store-nav.css';

type IconName = 'catalog' | 'blog' | 'lamp' | 'cart';
const paths: Record<IconName, string> = {
  catalog: 'M3 3h8v8H3z M15 3h6v8h-6z M3 15h8v6H3z M15 15h6v6h-6z',
  blog: 'M5 3h12a2 2 0 0 1 2 2v16H6a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2z M3 17h16 M7 7h8 M7 11h8',
  lamp: 'M7 4c3-1 7-1 10 0l4 10c-5 1-13 1-18 0L7 4z M12 15v5 M7 21h10',
  cart: 'M3 4h2l2.5 11h11l2-8H6 M9 19h.01 M18 19h.01'
};
function Icon({ name }: { name: IconName }) {
  return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

export default function StoreNav({ active, count, openCart, openLamp, lampRef }: {
  active: 'catalog' | 'blog';
  count?: number;
  openCart?: () => void;
  openLamp?: () => void;
  lampRef?: RefObject<HTMLButtonElement | null>;
}) {
  const cartLabel = `Carrito${count ? `, ${count} lámparas` : ''}`;
  const catalogHref = active === 'catalog' ? '#catalog-title' : '/muestrario#catalog-title';
  const studioHref = active === 'catalog' ? '#simulacion' : '/muestrario#simulacion';
  const homeHref = active === 'catalog' ? '#catalog-title' : '/muestrario';
  const cart = () => {
    const content = <><Icon name="cart" /><span>Carrito</span>{!!count && <span className="store-count">{count}</span>}</>;
    return openCart
      ? <button type="button" onClick={openCart} aria-label={cartLabel} aria-haspopup="dialog" className="store-cart">{content}</button>
      : <Link href="/muestrario?carrito=1" aria-label={cartLabel} className="store-cart">{content}</Link>;
  };
  return <>
    <header className="store-header">
      <div className="container store-header-inner">
        <Link href={homeHref} className="store-brand"><span className="store-brand-mark"><img src="/img/logo_f.png" alt="" width="32" height="32" /></span>F de Francisca</Link>
        <nav className="store-desktop-nav" aria-label="Navegación de tienda">
          <Link href={catalogHref} aria-current={active === 'catalog' ? 'page' : undefined}>Catálogo</Link>
          <Link href={studioHref}>Personalizar</Link>
          <Link href="/blog" aria-current={active === 'blog' ? 'page' : undefined}>Blog</Link>
        </nav>
        {cart()}
      </div>
    </header>
    <nav className="store-mobile-nav" aria-label="Navegación móvil de tienda">
      <Link href={catalogHref} aria-label="Catálogo" aria-current={active === 'catalog' ? 'page' : undefined}><Icon name="catalog" /><span>Catálogo</span></Link>
      <Link href="/blog" aria-label="Blog" aria-current={active === 'blog' ? 'page' : undefined}><Icon name="blog" /><span>Blog</span></Link>
      <Link href={homeHref} className="store-mobile-brand" aria-label="Inicio F de Francisca"><span className="store-brand-mark"><img src="/img/logo_f.png" alt="" width="26" height="26" /></span><span>Inicio</span></Link>
      {openLamp
        ? <button ref={lampRef} type="button" onClick={openLamp} aria-label="Ver mi lámpara" aria-haspopup="dialog"><Icon name="lamp" /><span>Mi lámpara</span></button>
        : <Link href="/muestrario?lampara=1" aria-label="Ver mi lámpara"><Icon name="lamp" /><span>Mi lámpara</span></Link>}
      {cart()}
    </nav>
  </>;
}
