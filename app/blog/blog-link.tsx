'use client';

import Link, { useLinkStatus } from 'next/link';
import type { ComponentProps } from 'react';

function LinkProgress() {
  const { pending } = useLinkStatus();
  return <span className={pending ? 'blog-link-progress is-pending' : 'blog-link-progress'} aria-hidden="true" />;
}

export default function BlogLink({ children, className, ...props }: ComponentProps<typeof Link>) {
  return <Link {...props} className={className}>{children}<LinkProgress /></Link>;
}
