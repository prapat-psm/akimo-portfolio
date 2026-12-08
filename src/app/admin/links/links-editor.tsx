'use client';

import { ui } from '@/components/ui';
import type { ContentOf } from '@/content/schemas';
import { saveContentAction } from '../actions';
import { AdminForm } from '../admin-form';
import { Rows } from '../rows';

type Link = ContentOf<'links'>['items'][number];

export function LinksEditor({ items }: { items: Link[] }) {
  return (
    <AdminForm action={saveContentAction.bind(null, 'links')}>
      <Rows
        initial={items}
        blank={() => ({ id: '', label: '', handle: '', href: null, primary: false })}
        addLabel="+ เพิ่มลิงก์"
        render={(l, i) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={ui.label}>
              id (a-z, 0-9, -)
              <input name="id" defaultValue={l.id} pattern="[a-z0-9-]{1,30}" required className={ui.input} />
            </label>
            <label className={ui.label}>
              ชื่อที่แสดง
              <input name="label" defaultValue={l.label} maxLength={40} required className={ui.input} />
            </label>
            <label className={ui.label}>
              ชื่อบัญชี / คำอธิบาย
              <input name="handle" defaultValue={l.handle} maxLength={60} required className={ui.input} />
            </label>
            <label className={ui.label}>
              URL (ว่าง = ซ่อน)
              <input name="href" defaultValue={l.href ?? ''} type="url" pattern="https://.+" className={ui.input} />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name="primary" value={i} defaultChecked={l.primary} /> ปุ่มจ้างงานหลัก
            </label>
          </div>
        )}
      />
    </AdminForm>
  );
}
