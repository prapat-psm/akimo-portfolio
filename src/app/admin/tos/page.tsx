import { getContent } from '@/server/content';
import { getDb } from '@/server/db';
import { requireAdmin } from '@/server/session';
import { TosEditor } from './tos-editor';

export default async function AdminTos() {
  await requireAdmin();
  const { items } = await getContent(getDb(), 'tos');
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <h1 className="text-2xl font-medium">เงื่อนไขการจ้าง</h1>
      <p className="text-sm text-ink-muted">ทุกครั้งที่บันทึก งานใหม่จะผูกกับเงื่อนไขฉบับนี้ (เก็บเวลาบันทึกไว้เป็นเลขฉบับ)</p>
      <TosEditor items={items} />
    </div>
  );
}
