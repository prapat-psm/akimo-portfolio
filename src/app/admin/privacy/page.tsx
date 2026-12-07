import { ui } from '@/components/ui';
import { getContent } from '@/server/content';
import { getDb } from '@/server/db';
import { requireAdmin } from '@/server/session';
import { saveContentAction } from '../actions';
import { AdminForm } from '../admin-form';

export default async function AdminPrivacy() {
  await requireAdmin();
  const c = await getContent(getDb(), 'privacy');
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <h1 className="text-2xl font-medium">นโยบายความเป็นส่วนตัว</h1>
      <AdminForm action={saveContentAction.bind(null, 'privacy')}>
        <label className={ui.label}>
          เนื้อหา (เว้น 1 บรรทัดว่างระหว่างย่อหน้า)
          <textarea name="paragraphs" defaultValue={c.paragraphs.join('\n\n')} rows={14} required className={ui.input} />
        </label>
      </AdminForm>
    </div>
  );
}
