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
      <div>
        <h1 className="text-3xl font-medium">จ้างงาน</h1>
        <p className="text-ink-muted">
          ในนาม {user.firstName} {user.lastName} ({user.email})
        </p>
      </div>
      <BookingForm
        types={types}
        commercialMultiplier={terms.commercialMultiplier}
        siteKey={turnstileKeys().site}
        idempotencyKey={crypto.randomUUID()}
      />
    </div>
  );
}
