import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCommissionTypes, isCommissionOpen } from '@/server/commissions';
import { getContent } from '@/server/content';
import { getDb } from '@/server/db';
import { turnstileKeys } from '@/server/request';
import { requireUser } from '@/server/session';
import { needsProfile } from '@/server/users';
import { BookingForm } from './booking-form';

export const metadata: Metadata = { title: 'จ้างงาน' };

export default async function BookPage() {
  const user = await requireUser('/commission/book');
  if (needsProfile(user)) redirect('/account/profile?next=/commission/book');

  const db = getDb();
  const [open, types, terms] = await Promise.all([isCommissionOpen(db), getCommissionTypes(db), getContent(db, 'commission')]);

  if (!open) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-3xl font-medium">จ้างงาน</h1>
        <p className="text-ink-muted">ตอนนี้ปิดรับงานชั่วคราว ติดตามรอบเปิดได้ที่หน้า <Link href="/links" className="text-peach-ink underline">ลิงก์</Link></p>
      </div>
    );
  }

  return (
    <div className="flex max-w-xl flex-col gap-6">
      <h1 className="text-3xl font-medium">จ้างงาน</h1>
      <section aria-label="ผู้จ้าง" className="flex items-center justify-between gap-4 rounded-2xl border border-peach-soft bg-page/40 px-5 py-4">
        <div className="flex items-center gap-3">
          <span aria-hidden className="grid size-10 place-items-center rounded-full bg-peach font-medium">
            {user.firstName?.slice(0, 1).toUpperCase()}
          </span>
          <div>
            <p className="text-xs text-ink-muted">จ้างในชื่อ</p>
            <p className="font-medium">
              {user.firstName} {user.lastName}
            </p>
            <p className="text-sm text-ink-muted">{user.email} · ใช้อีเมลนี้แจ้งสถานะงาน</p>
          </div>
        </div>
        <Link href="/account/profile?next=/commission/book" className="text-sm text-peach-ink underline underline-offset-4">
          แก้ไขชื่อ
        </Link>
      </section>
      <BookingForm
        types={types}
        commercialMultiplier={terms.commercialMultiplier}
        siteKey={turnstileKeys().site}
        idempotencyKey={crypto.randomUUID()}
      />
    </div>
  );
}
