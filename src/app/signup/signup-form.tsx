'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { authErrorMessage } from '@/components/auth/auth-error';
import { ui } from '@/components/ui';
import { authClient } from '@/lib/auth-client';
import { withWelcome } from '@/lib/welcome';

/** Email sign-up with first and last name (stored as "First Last", split again in syncUser). */
export function SignupForm({ next }: { next: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password'));
    if (password !== String(form.get('confirm'))) return setError('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
    setPending(true);
    try {
      const { error } = await authClient.signUp.email({
        email: String(form.get('email')).trim(),
        password,
        name: `${String(form.get('firstName')).trim()} ${String(form.get('lastName')).trim()}`,
        callbackURL: next,
      });
      if (error) return setError(authErrorMessage(error, 'สมัครไม่สำเร็จ'));
      // With "Verify email at signup" on there is no session yet: ask them to check their inbox.
      const { data } = await authClient.getSession();
      if (!data) return setSent(true);
      router.replace(withWelcome(next));
      router.refresh();
    } catch (err) {
      setError(authErrorMessage(err, 'สมัครไม่สำเร็จ'));
    } finally {
      setPending(false);
    }
  }

  if (sent) {
    return (
      <p role="status" className={ui.success}>
        สมัครเรียบร้อย กรุณากดลิงก์ยืนยันในอีเมลที่ส่งไป แล้วกลับมาเข้าสู่ระบบ
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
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
      <label className={ui.label}>
        อีเมล
        <input name="email" type="email" required autoComplete="email" className={ui.input} />
      </label>
      <label className={ui.label}>
        รหัสผ่าน (อย่างน้อย 8 ตัว)
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className={ui.input} />
      </label>
      <label className={ui.label}>
        ยืนยันรหัสผ่าน
        <input name="confirm" type="password" required minLength={8} autoComplete="new-password" className={ui.input} />
      </label>
      {error && <p role="alert" className={ui.error}>{error}</p>}
      <button type="submit" disabled={pending} className={`${ui.button} w-full`}>
        {pending ? 'กำลังสมัคร…' : 'สมัครสมาชิก'}
      </button>
    </form>
  );
}
