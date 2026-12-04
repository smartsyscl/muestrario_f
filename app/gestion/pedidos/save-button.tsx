'use client';

import { useFormStatus } from 'react-dom';

export function SaveButton({
  children,
  className = 'btn',
  disabled = false
}: {
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending || disabled}
      aria-busy={pending}
    >
      {pending && <span className="save-spinner" aria-hidden="true" />}
      {pending ? 'Guardando…' : children}
    </button>
  );
}
