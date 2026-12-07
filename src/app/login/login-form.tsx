'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ui } from '@/components/ui';
import { authClient } from '@/lib/auth-client';

type Mode = 'sign-in' | 'sign-up';

const message = (err: unknown) =>
  err && typeof err === 'object' && 'message' in err && typeof err.message === 'string' ? err.message : 'เข้าสู่ระบบไม่สำเร็จ';

/**
 * Talks to Neon Auth in the browser (through our /api/auth proxy). After a sign-in the
 * server reads the session cookie; the first server visit creates the row in `users`.
 */
export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('sign-in');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setPending(true);
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email')).trim();
    const password = String(form.get('password'));
    try {
      if (mode === 'sign-up') {
        const firstName = String(form.get('firstName')).trim();
        const lastName = String(form.get('lastName')).trim();
        const { error } = await authClient.signUp.email({
          email,
          password,
          name: `${firstName} ${lastName}`,
          callbackURL: next,
        });
        if (error) return setError(error.message ?? 'สมัครไม่สำเร็จ');
      } else {
        const { error } = await authClient.signIn.email({ email, password, callbackURL: next });
        if (error) {
          if (error.status === 403) return setNotice('กรุณายืนยันอีเมลจากลิงก์ที่ส่งไปก่อน แล้วเข้าสู่ระบบอีกครั้ง');
          return setError(error.message ?? 'อีเมลหรือรหัสผ่านไม่ถูกต้อง');
        }
      }
      const { data } = await authClient.getSession();
      if (!data) return setNotice('สมัครแล้ว กรุณายืนยันอีเมลจากลิงก์ที่ส่งไป แล้วเข้าสู่ระบบ');
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError(message(err));
    } finally {
      setPending(false);
    }
  }

  async function google() {
    setError(null);
    try {
      await authClient.signIn.social({ provider: 'google', callbackURL: next });
    } catch (err) {
      setError(message(err));
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <button type="button" onClick={google} className={`${ui.buttonGhost} w-full`}>
        เข้าสู่ระบบด้วย Google
      </button>
      <p className="text-center text-sm text-ink-muted">หรือใช้อีเมล</p>

      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {mode === 'sign-up' && (
          <div className="grid grid-cols-2 gap-3">
            <label className={ui.label}>
              ชื่อ
              <input name="firstName" required maxLength={60} autoComplete="given-name" className={ui.input} />
            </label>
            <label className={ui.label}>
              นามสกุล
              <input name="lastName" required maxLength={60} autoComplete="family-name" className={ui.input} />
            </label>
          </div>
        )}
        <label className={ui.label}>
          อีเมล
          <input name="email" type="email" required autoComplete="email" className={ui.input} />
        </label>
        <label className={ui.label}>
          รหัสผ่าน
          <input
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
            className={ui.input}
          />
        </label>
        {error && <p role="alert" className={ui.error}>{error}</p>}
        {notice && <p role="status" className={ui.success}>{notice}</p>}
        <button type="submit" disabled={pending} className={`${ui.button} w-full`}>
          {pending ? 'กำลังดำเนินการ…' : mode === 'sign-up' ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ'}
        </button>
      </form>

      <button
        type="button"
        onClick={() => setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in')}
        className="text-sm text-peach-ink underline underline-offset-4"
      >
        {mode === 'sign-in' ? 'ยังไม่มีบัญชี? สมัครสมาชิก' : 'มีบัญชีแล้ว? เข้าสู่ระบบ'}
      </button>
    </div>
  );
}
