'use client';

import { ui } from '@/components/ui';
import { saveContentAction } from '../actions';
import { AdminForm } from '../admin-form';
import { Rows } from '../rows';

type Item = { title: string; body: string };

export function TosEditor({ items }: { items: Item[] }) {
  return (
    <AdminForm action={saveContentAction.bind(null, 'tos')}>
      <Rows
        initial={items}
        blank={() => ({ title: '', body: '' })}
        addLabel="+ เพิ่มข้อ"
        render={(it) => (
          <>
            <label className={ui.label}>
              หัวข้อ
              <input name="title" defaultValue={it.title} maxLength={80} required className={ui.input} />
            </label>
            <label className={ui.label}>
              รายละเอียด
              <textarea name="body" defaultValue={it.body} maxLength={2000} rows={3} required className={ui.input} />
            </label>
          </>
        )}
      />
    </AdminForm>
  );
}
