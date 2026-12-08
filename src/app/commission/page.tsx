import type { Metadata } from 'next';
import Link from 'next/link';
import { ExternalButton } from '@/components/external-button';
import { PriceTable } from '@/components/price-table';
import { getCommissionTypes, isCommissionOpen } from '@/server/commissions';
import { getContent, getVisibleLinks } from '@/server/content';
import { getDb } from '@/server/db';

export const metadata: Metadata = { title: 'ราคา' };

export default async function CommissionPage() {
  const db = getDb();
  const [t, types, open, links] = await Promise.all([
    getContent(db, 'commission'),
    getCommissionTypes(db),
    isCommissionOpen(db),
    getVisibleLinks(db),
  ]);
  const hire = links.find((l) => l.primary);

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-3">
        <h1 className="text-3xl font-medium">ราคาค่าจ้าง</h1>
        <p className="max-w-[60ch] whitespace-pre-line text-ink-muted">{t.intro}</p>
        <p className="text-ink-muted">
          งานใช้เชิงพาณิชย์คิด ×{t.commercialMultiplier} · ระยะเวลา {t.deliveryDaysMin}–{t.deliveryDaysMax} วัน
        </p>
        <p
          role="status"
          className={`w-fit rounded-full px-4 py-1 text-sm ${open ? 'bg-peach text-ink' : 'border border-peach-soft text-ink-muted'}`}
        >
          {open ? 'เปิดรับงานอยู่' : 'ปิดรับงานชั่วคราว'}
        </p>
      </section>

      <PriceTable items={types} />

      <section className="flex flex-col gap-4">
        <h2 className="text-2xl font-medium">ขั้นตอนการจ้าง</h2>
        <ol className="grid gap-3 sm:grid-cols-2">
          {t.steps.map((s, i) => (
            <li key={i} className="flex gap-3 rounded-2xl bg-page/60 px-4 py-3">
              <span className="font-display text-peach-ink">{i + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
        <p className="text-sm text-ink-muted">
          อ่าน<Link href="/tos" className="text-peach-ink underline">เงื่อนไขการจ้าง</Link>ก่อนส่งงานทุกครั้ง
        </p>
        <div className="flex flex-wrap gap-4">
          {open && (
            <Link
              href="/commission/book"
              className="rounded-full bg-peach px-6 py-3 font-display font-medium text-ink hover:bg-peach-soft"
            >
              กรอกฟอร์มจ้างงาน
            </Link>
          )}
          {hire && <ExternalButton href={hire.href}>จ้างงานผ่าน {hire.label}</ExternalButton>}
        </div>
      </section>
    </div>
  );
}
