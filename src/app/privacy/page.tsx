import type { Metadata } from 'next';
import { getContent } from '@/server/content';
import { getDb } from '@/server/db';

export const metadata: Metadata = { title: 'ความเป็นส่วนตัว' };

export default async function PrivacyPage() {
  const { paragraphs } = await getContent(getDb(), 'privacy');
  return (
    <div className="flex max-w-[65ch] flex-col gap-4">
      <h1 className="text-3xl font-medium">นโยบายความเป็นส่วนตัว</h1>
      {paragraphs.map((p, i) => (
        <p key={i} className="whitespace-pre-line text-ink-muted">
          {p}
        </p>
      ))}
    </div>
  );
}
