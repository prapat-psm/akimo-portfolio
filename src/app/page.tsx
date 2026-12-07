import Link from 'next/link';
import { ExternalButton } from '@/components/external-button';
import { GalleryGrid } from '@/components/gallery-grid';
import { formatMoney } from '@/lib/money';
import { getPublishedArtworks } from '@/server/artworks';
import { getCommissionTypes, isCommissionOpen } from '@/server/commissions';
import { getContent, getVisibleLinks } from '@/server/content';
import { getDb } from '@/server/db';

export default async function HomePage() {
  const db = getDb();
  const [home, terms, types, open, artworks, links] = await Promise.all([
    getContent(db, 'home'),
    getContent(db, 'commission'),
    getCommissionTypes(db),
    isCommissionOpen(db),
    getPublishedArtworks(db, 6),
    getVisibleLinks(db),
  ]);
  const from = types.reduce<(typeof types)[number] | null>(
    (min, c) => (!min || c.thb.amountMinor < min.thb.amountMinor ? c : min),
    null,
  );
  const hire = links.find((l) => l.primary);

  return (
    <div className="flex flex-col gap-14">
      <section className="flex flex-col gap-5">
        <p className="font-display text-sm uppercase tracking-[0.12em] text-peach-ink">{home.eyebrow}</p>
        <h1 className="text-4xl font-medium leading-tight sm:text-5xl">{home.title}</h1>
        <p className="max-w-[60ch] whitespace-pre-line text-lg text-ink-muted">{home.intro}</p>
        <p className="text-ink-muted">
          {from && <>เริ่มต้นที่ {formatMoney(from.thb)} · </>}ใช้เวลาประมาณ {terms.deliveryDaysMin}–{terms.deliveryDaysMax} วัน ·{' '}
          <span className={open ? 'text-peach-ink' : ''}>{open ? 'เปิดรับงานอยู่' : 'ปิดรับงานชั่วคราว'}</span>
        </p>
        <div className="flex flex-wrap items-center gap-4">
          {open && (
            <Link
              href="/commission/book"
              className="rounded-full bg-peach px-6 py-3 font-display font-medium text-ink hover:bg-peach-soft"
            >
              จ้างงานผ่านเว็บ
            </Link>
          )}
          {hire && <ExternalButton href={hire.href}>จ้างงานผ่าน {hire.label}</ExternalButton>}
          <Link href="/commission" className="font-display text-peach-ink underline underline-offset-4">
            ดูราคาทั้งหมด
          </Link>
        </div>
      </section>

      <section className="flex flex-col gap-5">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-2xl font-medium">ผลงานล่าสุด</h2>
          {artworks.length > 0 && (
            <Link href="/gallery" className="text-sm text-peach-ink underline underline-offset-4">
              ดูทั้งหมด
            </Link>
          )}
        </div>
        <GalleryGrid items={artworks} />
      </section>
    </div>
  );
}
