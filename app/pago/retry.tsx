'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import styles from './payment.module.css';

export default function Retry({ manual = false }: { manual?: boolean }) {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (manual || attempt >= 3) return;
    const timer = setTimeout(() => {
      setAttempt(value => value + 1);
      router.refresh();
    }, 5000 * (attempt + 1));
    return () => clearTimeout(timer);
  }, [attempt, manual, router]);
  return manual || attempt >= 3
    ? <button type="button" className={styles.primary} onClick={() => router.refresh()}>Consultar estado</button>
    : <span role="status" className={styles.headerLabel}>Consultando el estado del pago…</span>;
}
