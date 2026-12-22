'use client';

import type { ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { verifyLogin } from './actions';
import WorkshopSkeleton from '../workshop-skeleton';

function VerificationProgress() {
  const { pending } = useFormStatus();
  if (!pending) return null;
  return (
    <div className="verification-overlay" role="status" aria-live="polite">
      <div className="verification-content">
        <p>Verificando acceso…</p>
        <WorkshopSkeleton />
      </div>
    </div>
  );
}

async function submitCode(form: FormData) {
  // Let the loading state become visible during the handoff to the desk.
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    await new Promise(resolve => setTimeout(resolve, 400));
  }
  await verifyLogin(form);
}

export default function VerifyForm({ className, children }: { className: string; children: ReactNode }) {
  return <form className={className} action={submitCode}>{children}<VerificationProgress /></form>;
}
