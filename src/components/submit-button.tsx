'use client';

import type { ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { ui } from './ui';

/**
 * Submit button that shows it is working. Must sit inside a <form>; reads the
 * parent form's pending state, so plain server-action forms get feedback too.
 */
export function SubmitButton({
  children,
  pendingLabel = 'กำลังบันทึก…',
  className = ui.button,
}: {
  children: ReactNode;
  pendingLabel?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={className}>
      {pending && <Spinner />}
      {pending ? pendingLabel : children}
    </button>
  );
}

export function Spinner() {
  return (
    <span
      aria-hidden
      className="mr-2 inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
    />
  );
}
