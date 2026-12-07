import type { Metadata } from 'next';
import { getContent } from '@/server/content';
import { getDb } from '@/server/db';

export const metadata: Metadata = { title: 'เงื่อนไขการจ้าง' };

export default async function TosPage() {
  const { items } = await getContent(getDb(), 'tos');
  return (
    <div className="flex max-w-[65ch] flex-col gap-6">
      <h1 className="text-3xl font-medium">เงื่อนไขการจ้าง</h1>
      <dl className="flex flex-col divide-y divide-dotted divide-peach-soft">
        {items.map((term, i) => (
          <div key={i} className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr] sm:gap-6">
            <dt className="font-display font-medium">{term.title}</dt>
            <dd className="whitespace-pre-line text-ink-muted">{term.body}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
