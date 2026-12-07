import type { Metadata } from 'next';
import { safeNext } from '@/lib/safe-next';
import { requireUser } from '@/server/session';
import { ProfileForm } from './profile-form';

export const metadata: Metadata = { title: 'ข้อมูลของฉัน' };

export default async function ProfilePage({ searchParams }: PageProps<'/account/profile'>) {
  const user = await requireUser('/account/profile');
  const { next } = await searchParams;
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-6">
      <h1 className="text-3xl font-medium">ชื่อ-นามสกุล</h1>
      <p className="text-ink-muted">ใช้ในการติดต่อและออกใบงาน</p>
      <ProfileForm
        firstName={user.firstName}
        lastName={user.lastName}
        next={safeNext(typeof next === 'string' ? next : null)}
      />
    </div>
  );
}
