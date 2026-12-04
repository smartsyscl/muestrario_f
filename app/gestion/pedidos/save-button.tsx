'use client';

import { useFormStatus } from 'react-dom';

export function SaveButton({
  children,
  className = 'btn'
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      aria-busy={pending}
    >
      {pending && <span className="save-spinner" aria-hidden="true" />}
      {pending ? 'Guardando…' : children}
    </button>
  );
}
