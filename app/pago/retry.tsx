'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function Retry() {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (attempt >= 3) return;
    const timer = setTimeout(() => {
      setAttempt(value => value + 1);
      router.refresh();
    }, 5000 * (attempt + 1));
    return () => clearTimeout(timer);
  }, [attempt, router]);
  return attempt >= 3
    ? <p><button onClick={() => router.refresh()}>Consultar estado</button></p>
    : <p role="status">Consultando el estado del pago…</p>;
}
