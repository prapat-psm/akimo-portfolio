import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { GoogleButton } from '@/components/auth/google-button';
import { ui } from '@/components/ui';
import { safeNext } from '@/lib/safe-next';
import { getCurrentUser } from '@/server/session';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'เข้าสู่ระบบ' };

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const { next, error } = await searchParams;
  const target = safeNext(typeof next === 'string' ? next : null);
  if (await getCurrentUser()) redirect(target);
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-6">
      <h1 className="text-3xl font-medium">เข้าสู่ระบบ</h1>
      {error === 'oauth' && (
        <p role="alert" className={ui.error}>
          เข้าสู่ระบบด้วย Google ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง
        </p>
      )}
      <LoginForm next={target} />
      <p className="text-center text-sm text-ink-muted">หรือ</p>
      <GoogleButton next={target} />
      <p className="text-center text-sm">
        ยังไม่มีบัญชี?{' '}
        <Link href={`/signup?next=${encodeURIComponent(target)}`} className="text-peach-ink underline underline-offset-4">
          สมัครสมาชิก
        </Link>
      </p>
    </div>
  );
}
