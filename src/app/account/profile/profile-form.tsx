'use client';

import { useActionState } from 'react';
import { ui } from '@/components/ui';
import { updateProfile, type ProfileState } from '../actions';

export function ProfileForm({ firstName, lastName, next }: { firstName: string; lastName: string; next: string }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateProfile, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <label className={ui.label}>
        ชื่อ
        <input name="firstName" defaultValue={firstName} required maxLength={60} className={ui.input} />
      </label>
      <label className={ui.label}>
        นามสกุล
        <input name="lastName" defaultValue={lastName} required maxLength={60} className={ui.input} />
      </label>
      {state.error && <p role="alert" className={ui.error}>{state.error}</p>}
      <button disabled={pending} className={ui.button}>
        {pending ? 'กำลังบันทึก…' : 'บันทึก'}
      </button>
    </form>
  );
}
