import Image from 'next/image';
import Link from 'next/link';
import type { GalleryItem } from '@/server/artworks';

export function GalleryGrid({ items }: { items: GalleryItem[] }) {
  if (items.length === 0) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-peach-soft px-6 py-12 text-center">
        <p className="font-display text-lg">กำลังจัดเตรียมผลงาน</p>
        <p className="mt-1 text-sm text-ink-muted">
          ระหว่างนี้ดูผลงานทั้งหมดได้ที่ <Link href="/links" className="text-peach-ink underline">VGen และ X</Link>
        </p>
      </div>
    );
  }

  return (
    <ul className="columns-2 gap-4 sm:columns-3 [&>li]:mb-4">
      {items.map((a) => (
        <li key={a.id} className="break-inside-avoid">
          <figure className="overflow-hidden rounded-2xl bg-page">
            <Image
              src={a.src}
              alt={a.typeName ? `${a.title} (${a.typeName})` : a.title}
              width={a.width}
              height={a.height}
              className="h-auto w-full"
              sizes="(min-width: 640px) 30vw, 50vw"
            />
            {a.typeName && <figcaption className="px-3 py-2 text-xs text-ink-muted">{a.typeName}</figcaption>}
          </figure>
        </li>
      ))}
    </ul>
  );
}
