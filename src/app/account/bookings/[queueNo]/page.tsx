import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BookingStepper } from '@/components/account/booking-stepper';
import { ui } from '@/components/ui';
import { formatMoney } from '@/lib/money';
import { getBookingForViewer } from '@/server/bookings';
import { getDb } from '@/server/db';
import { requireUser } from '@/server/session';

export const metadata: Metadata = { title: 'รายละเอียดงาน', robots: { index: false, follow: false } };

const PAYMENT_TYPE = { DEPOSIT: 'มัดจำ 50%', FINAL: 'ส่วนที่เหลือ 50%' } as const;
const PAYMENT_STATUS = { PENDING: 'รอตรวจสลิป', VERIFIED: 'ยืนยันแล้ว', REJECTED: 'สลิปไม่ผ่าน' } as const;

const thb = (amountMinor: number) => formatMoney({ amountMinor, currency: 'THB' });
const date = (d: Date) => d.toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'short' });

export default async function BookingDetailPage({ params }: PageProps<'/account/bookings/[queueNo]'>) {
  const { queueNo } = await params;
  const user = await requireUser(`/account/bookings/${encodeURIComponent(queueNo)}`);
  const booking = /^\d{1,9}$/.test(queueNo) ? await getBookingForViewer(getDb(), Number(queueNo), user) : null;
  if (!booking) notFound();

  const price = booking.finalPriceThbMinor ?? booking.totalThbMinor;
  const deposit = Math.round(price / 2);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-1">
        <Link href={user.isAdmin && booking.userId !== user.id ? '/admin' : '/account'} className="text-sm text-peach-ink underline underline-offset-4">
          ← กลับ
        </Link>
        <h1 className="text-3xl font-medium">
          <span className="font-display">#{booking.queueNo}</span> {booking.commissionName}
        </h1>
        <p className="text-sm text-ink-muted">ส่งเมื่อ {date(booking.createdAt)} · อัปเดตล่าสุด {date(booking.updatedAt)}</p>
      </div>

      <section aria-label="สถานะงาน" className={ui.card}>
        <BookingStepper status={booking.status} />
      </section>

      <section className={`${ui.card} grid gap-3 sm:grid-cols-2`}>
        <h2 className="text-xl font-medium sm:col-span-2">ราคา</h2>
        <p>
          {thb(booking.unitPriceThbMinor)} × {booking.characters} ตัวละคร
          {booking.commercial && ' · ใช้เชิงพาณิชย์'}
        </p>
        <p className="sm:text-right">
          รวม <span className="font-medium">{thb(price)}</span>
          {booking.finalPriceThbMinor != null && <span className="text-sm text-ink-muted"> (ราคาที่ Akimo ยืนยัน)</span>}
        </p>
        <p className="text-sm text-ink-muted sm:col-span-2">
          มัดจำ 50% = {thb(deposit)} หลังได้ภาพร่าง · ส่วนที่เหลือ {thb(price - deposit)} ก่อนรับไฟล์เต็ม
        </p>
      </section>

      <section className={`${ui.card} flex flex-col gap-2`}>
        <h2 className="text-xl font-medium">รายละเอียดที่ส่งไป</h2>
        <p className="whitespace-pre-line">{booking.brief}</p>
        <p className="text-sm text-ink-muted">
          {booking.clientName} · {booking.clientEmail}
        </p>
      </section>

      <section className={`${ui.card} flex flex-col gap-2`}>
        <h2 className="text-xl font-medium">การชำระเงิน</h2>
        {booking.payments.length === 0 ? (
          <p className="text-ink-muted">ยังไม่มีการชำระเงิน</p>
        ) : (
          <ul className="flex flex-col divide-y divide-dotted divide-peach-soft">
            {booking.payments.map((p) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>
                  {PAYMENT_TYPE[p.type]} · {thb(p.amountThbMinor)}
                </span>
                <span className="text-sm text-ink-muted">
                  {PAYMENT_STATUS[p.status]} · {date(p.verifiedAt ?? p.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
