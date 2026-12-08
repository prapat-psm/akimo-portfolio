import Link from 'next/link';
import { SubmitButton } from '@/components/submit-button';
import { ui } from '@/components/ui';
import { STATUS_LABEL } from '@/lib/booking-status';
import { formatMoney } from '@/lib/money';
import { isCommissionOpen } from '@/server/commissions';
import { getDb } from '@/server/db';
import { requireAdmin } from '@/server/session';
import { setCommissionsOpen } from './actions';

export default async function AdminHome() {
  await requireAdmin();
  const db = getDb();
  const [open, pending, recent] = await Promise.all([
    isCommissionOpen(db),
    db.booking.count({ where: { status: 'PENDING' } }),
    db.booking.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { id: true, queueNo: true, clientName: true, clientEmail: true, commissionName: true, commercial: true, totalThbMinor: true, status: true, brief: true, createdAt: true },
    }),
  ]);

  return (
    <div className="flex flex-col gap-8">
      <section className={`${ui.card} flex flex-wrap items-center justify-between gap-4`}>
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-medium">
            รับงาน:
            <span className={`rounded-full px-3 py-0.5 text-base ${open ? 'bg-green-100 text-green-800' : 'bg-red-50 text-red-800'}`}>
              {open ? 'เปิดอยู่' : 'ปิดอยู่'}
            </span>
          </h1>
          <p className="text-sm text-ink-muted">รองานตอบรับ {pending} งาน</p>
        </div>
        <form action={setCommissionsOpen.bind(null, !open)}>
          <SubmitButton pendingLabel={open ? 'กำลังปิดรับงาน…' : 'กำลังเปิดรับงาน…'}>
            {open ? 'ปิดรับงาน' : 'เปิดรับงาน'}
          </SubmitButton>
        </form>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-medium">งานล่าสุด</h2>
        {recent.length === 0 && <p className="text-ink-muted">ยังไม่มีงาน</p>}
        <ul className="flex flex-col gap-3">
          {recent.map((b) => (
            <li key={b.id} className={ui.card}>
              <details>
                <summary className="flex cursor-pointer flex-wrap justify-between gap-2">
                  <span>
                    <span className="font-display">#{b.queueNo}</span> {b.commissionName}
                    {b.commercial && ' (commercial)'} · {b.clientName}
                  </span>
                  <span className="text-sm text-ink-muted">
                    {formatMoney({ amountMinor: b.totalThbMinor, currency: 'THB' })} · {STATUS_LABEL[b.status]} ·{' '}
                    {b.createdAt.toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok' })}
                  </span>
                </summary>
                <p className="mt-3 text-sm text-ink-muted">{b.clientEmail}</p>
                <p className="mt-2 whitespace-pre-line">{b.brief}</p>
                <Link href={`/account/bookings/${b.queueNo}`} className="mt-3 inline-block text-sm text-peach-ink underline underline-offset-4">
                  เปิดหน้ารายละเอียดงาน
                </Link>
              </details>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
