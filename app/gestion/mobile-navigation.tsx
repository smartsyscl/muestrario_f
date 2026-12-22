import Link from 'next/link';

const items = [
  ['Resumen', '/gestion/pedidos', 'M3 4h7v7H3z M14 4h7v7h-7z M3 15h7v7H3z M14 15h7v7h-7z'],
  ['Pedidos', '/gestion/pedidos?vista=pedidos', 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6'],
  ['Agenda', '/gestion/pedidos?vista=agenda', 'M4 6h16v15H4z M4 10h16 M8 3v5 M16 3v5'],
  ['Analíticas', '/gestion/pedidos?vista=analiticas', 'M3 20h18 M6 16v-5 M12 16V5 M18 16V8'],
  ['Cuenta', '/gestion/cuenta', 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M5 21v-2a7 7 0 0 1 14 0v2']
];

export default function MobileNavigation({ active }: { active: string }) {
  return <nav className="work-nav mobile-work-nav" aria-label="Taller">
    {items.map(([label, href, icon]) => <Link key={label} href={href} aria-current={active === label ? 'page' : undefined}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icon} /></svg>
      {label}
    </Link>)}
  </nav>;
}
