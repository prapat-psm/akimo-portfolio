'use client';

import { useActionState, type ReactNode } from 'react';
import { Spinner } from '@/components/submit-button';
import { ui } from '@/components/ui';
import type { AdminState } from './actions';

/** Form + save button + result message, shared by every admin editor. */
export function AdminForm({
  action,
  children,
  submit = 'บันทึก',
  encType,
}: {
  action: (prev: AdminState, form: FormData) => Promise<AdminState>;
  children: ReactNode;
  submit?: string;
  encType?: 'multipart/form-data';
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} encType={encType} className="flex flex-col gap-4">
      {children}
      {state.error && <p role="alert" className={`${ui.error} whitespace-pre-line`}>{state.error}</p>}
      {state.ok && <p role="status" className={ui.success}>{state.ok}</p>}
      <button disabled={pending} aria-busy={pending} className={ui.button}>
        {pending && <Spinner />}
        {pending ? 'กำลังบันทึก…' : submit}
      </button>
    </form>
  );
}
