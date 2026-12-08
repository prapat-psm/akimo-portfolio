'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { authErrorMessage } from '@/components/auth/auth-error';
import { ui } from '@/components/ui';
import { authClient } from '@/lib/auth-client';
import { withWelcome } from '@/lib/welcome';

/**
 * Email + password sign-in only (sign-up lives on /signup).
 * Talks to Neon Auth in the browser through our /api/auth proxy; the first server
 * visit afterwards creates the row in `users`.
 */
export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const form = new FormData(event.currentTarget);
    try {
      const { error } = await authClient.signIn.email({
        email: String(form.get('email')).trim(),
        password: String(form.get('password')),
        callbackURL: next,
      });
      if (error) {
        setError(
          error.status === 403
            ? 'ยังไม่ได้ยืนยันอีเมล กรุณากดลิงก์ในอีเมลที่ส่งไปก่อน แล้วเข้าสู่ระบบอีกครั้ง'
            : 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
        );
        return;
      }
      router.replace(withWelcome(next));
      router.refresh();
    } catch (err) {
      setError(authErrorMessage(err, 'เข้าสู่ระบบไม่สำเร็จ'));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <label className={ui.label}>
        อีเมล
        <input name="email" type="email" required autoComplete="email" className={ui.input} />
      </label>
      <label className={ui.label}>
        รหัสผ่าน
        <input name="password" type="password" required autoComplete="current-password" className={ui.input} />
      </label>
      {error && <p role="alert" className={ui.error}>{error}</p>}
      <button type="submit" disabled={pending} className={`${ui.button} w-full`}>
        {pending ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}
      </button>
    </form>
  );
}
