'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { syncDeposits } from './actions';

export function DepositSync({ references }: { references: string }) {
  const router = useRouter();
  useEffect(() => {
    const ids = references.split(',');
    let stopped = false;
    let running = false;
    let timer: ReturnType<typeof setTimeout>;

    async function check() {
      if (running || stopped || document.hidden) return;
      running = true;
      clearTimeout(timer);
      try {
        for (let offset = 0; offset < ids.length && !stopped; offset += 3) {
          const changed = await syncDeposits(ids.slice(offset, offset + 3));
          if (changed && !stopped) {
            router.refresh();
            break;
          }
        }
      } catch {
        console.warn('No se pudo actualizar el estado de los abonos.');
      } finally {
        running = false;
        if (!stopped) timer = setTimeout(check, 60000);
      }
    }

    void check();
    document.addEventListener('visibilitychange', check);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [references, router]);
  return null;
}
