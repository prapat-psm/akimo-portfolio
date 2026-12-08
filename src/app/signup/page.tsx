import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { GoogleButton } from '@/components/auth/google-button';
import { safeNext } from '@/lib/safe-next';
import { getCurrentUser } from '@/server/session';
import { SignupForm } from './signup-form';

export const metadata: Metadata = { title: 'สมัครสมาชิก' };

export default async function SignupPage({ searchParams }: PageProps<'/signup'>) {
  const { next } = await searchParams;
  const target = safeNext(typeof next === 'string' ? next : null);
  if (await getCurrentUser()) redirect(target);
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-6">
      <h1 className="text-3xl font-medium">สมัครสมาชิก</h1>
      <GoogleButton next={target} label="สมัครด้วย Google" />
      <p className="text-center text-sm text-ink-muted">หรือสมัครด้วยอีเมล</p>
      <SignupForm next={target} />
      <p className="text-center text-sm">
        มีบัญชีแล้ว?{' '}
        <Link href={`/login?next=${encodeURIComponent(target)}`} className="text-peach-ink underline underline-offset-4">
          เข้าสู่ระบบ
        </Link>
      </p>
    </div>
  );
}
