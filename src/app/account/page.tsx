import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ui } from '@/components/ui';
import { formatMoney } from '@/lib/money';
import { getDb } from '@/server/db';
import { requireUser } from '@/server/session';
import { needsProfile } from '@/server/users';
import { signOut } from './actions';

export const metadata: Metadata = { title: 'บัญชีของฉัน' };

const STATUS: Record<string, string> = {
  PENDING: 'รอ Akimo ตอบรับ',
  ACCEPTED: 'รับงานแล้ว กำลังร่าง',
  DEPOSIT_DUE: 'รอโอนมัดจำ',
  IN_PROGRESS: 'กำลังวาด',
  FINAL_DUE: 'รอชำระส่วนที่เหลือ',
  COMPLETED: 'เสร็จแล้ว',
  REJECTED: 'ไม่รับงาน',
  CANCELLED: 'ยกเลิก',
};

export default async function AccountPage({ searchParams }: PageProps<'/account'>) {
  const user = await requireUser('/account');
  if (needsProfile(user)) redirect('/account/profile?next=/account');
  const { booked } = await searchParams;

  const bookings = await getDb().booking.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    select: { id: true, queueNo: true, commissionName: true, totalThbMinor: true, status: true, createdAt: true },
  });

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-medium">สวัสดี {user.firstName}</h1>
          <p className="text-ink-muted">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {user.isAdmin && (
            <Link href="/admin" className={ui.button}>
              หลังบ้าน
            </Link>
          )}
          <Link href="/account/profile" className={ui.buttonGhost}>
            แก้ไขชื่อ
          </Link>
          <form action={signOut}>
            <button className={ui.buttonGhost}>ออกจากระบบ</button>
          </form>
        </div>
      </section>

      {typeof booked === 'string' && (
        <p role="status" className={ui.success}>
          ส่งงานเรียบร้อย คิวที่ #{booked} Akimo จะติดต่อกลับทางอีเมล
        </p>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-medium">งานของฉัน</h2>
        {bookings.length === 0 ? (
          <p className="text-ink-muted">
            ยังไม่มีงาน{' '}
            <Link href="/commission/book" className="text-peach-ink underline">
              จ้างงานเลย
            </Link>
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-dotted divide-peach-soft">
            {bookings.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span>
                  <span className="font-display">#{b.queueNo}</span> {b.commissionName}
                </span>
                <span className="text-sm text-ink-muted">
                  {formatMoney({ amountMinor: b.totalThbMinor, currency: 'THB' })} · {STATUS[b.status]}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
