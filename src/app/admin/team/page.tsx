import { SubmitButton } from '@/components/submit-button';
import { ui } from '@/components/ui';
import { getDb } from '@/server/db';
import { requireAdmin } from '@/server/session';
import { parseAdminEmails } from '@/server/users';
import { removeAdmin } from '../actions';
import { AddAdminForm } from './add-admin-form';

export default async function AdminTeam() {
  const me = await requireAdmin();
  const owners = parseAdminEmails(process.env.ADMIN_EMAILS);
  const admins = await getDb().user.findMany({
    where: { role: 'ADMIN' },
    orderBy: { createdAt: 'asc' },
    select: { id: true, email: true, firstName: true, lastName: true },
  });

  return (
    <div className="flex max-w-xl flex-col gap-6">
      <h1 className="text-2xl font-medium">ทีมงาน</h1>
      <p className="text-sm text-ink-muted">
        ทีมงานเข้าหลังบ้านได้ทุกหน้า เจ้าของ (ตั้งใน ADMIN_EMAILS) ลบออกจากที่นี่ไม่ได้ · ต้องยืนยันอีเมลแล้วเท่านั้นถึงเข้าได้
      </p>
      <ul className="flex flex-col divide-y divide-dotted divide-peach-soft">
        {admins.map((a) => (
          <li key={a.id} className="flex items-center justify-between gap-3 py-3">
            <span>
              {a.firstName} {a.lastName} <span className="text-sm text-ink-muted">{a.email}</span>
              {owners.has(a.email) && <span className="ml-2 text-xs text-peach-ink">เจ้าของ</span>}
            </span>
            {a.id !== me.id && !owners.has(a.email) && (
              <form action={removeAdmin.bind(null, a.id)}>
                <SubmitButton pendingLabel="กำลังเอาออก…" className="text-sm text-red-800 underline">เอาออก</SubmitButton>
              </form>
            )}
          </li>
        ))}
      </ul>
      <section className={ui.card}>
        <AddAdminForm />
      </section>
    </div>
  );
}
