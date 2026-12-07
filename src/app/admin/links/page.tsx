import { getContent } from '@/server/content';
import { getDb } from '@/server/db';
import { requireAdmin } from '@/server/session';
import { LinksEditor } from './links-editor';

export default async function AdminLinks() {
  await requireAdmin();
  const { items } = await getContent(getDb(), 'links');
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <h1 className="text-2xl font-medium">ลิงก์</h1>
      <p className="text-sm text-ink-muted">ใช้ในหน้าลิงก์ ท้ายเว็บ และปุ่ม &quot;จ้างงานผ่าน …&quot;</p>
      <LinksEditor items={items} />
    </div>
  );
}
