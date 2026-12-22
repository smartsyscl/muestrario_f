'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useOptimistic, useTransition, type ReactNode } from 'react';

export default function OrderFilters({ state, items, children }: {
  state: string; items: { key: string; label: string; href: string }[]; children: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [active, select] = useOptimistic(state, (_previous, next: string) => next);
  return <div className="filter-workspace">
    <nav className="ledger-filters" aria-label="Filtrar por estado">
      {items.map(item => <Link key={item.key} href={item.href} scroll={false}
        aria-current={active === item.key ? 'page' : undefined}
        onNavigate={event => {
          event.preventDefault();
          if (active === item.key) return;
          startTransition(() => { select(item.key); router.push(item.href, { scroll: false }); });
        }}>{item.label}</Link>)}
    </nav>
    <div className="filter-results" aria-busy={pending}>
      <div key={state} className="filter-results-content">{children}</div>
    </div>
    <span className="loading-sr" role="status">{pending ? 'Actualizando pedidos…' : ''}</span>
  </div>;
}
