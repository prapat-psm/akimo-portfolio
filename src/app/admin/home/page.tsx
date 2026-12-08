import { ui } from '@/components/ui';
import { getContent } from '@/server/content';
import { getDb } from '@/server/db';
import { requireAdmin } from '@/server/session';
import { saveContentAction } from '../actions';
import { AdminForm } from '../admin-form';

export default async function AdminHomeContent() {
  await requireAdmin();
  const c = await getContent(getDb(), 'home');
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <h1 className="text-2xl font-medium">หน้าแรก</h1>
      <AdminForm action={saveContentAction.bind(null, 'home')}>
        <label className={ui.label}>
          ข้อความเล็กด้านบน
          <input name="eyebrow" defaultValue={c.eyebrow} maxLength={60} required className={ui.input} />
        </label>
        <label className={ui.label}>
          หัวข้อ
          <input name="title" defaultValue={c.title} maxLength={120} required className={ui.input} />
        </label>
        <label className={ui.label}>
          คำแนะนำตัว
          <textarea name="intro" defaultValue={c.intro} maxLength={600} rows={4} required className={ui.input} />
        </label>
      </AdminForm>
    </div>
  );
}
