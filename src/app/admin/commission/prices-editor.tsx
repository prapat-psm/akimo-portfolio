'use client';

import { useState } from 'react';
import { ui } from '@/components/ui';
import { savePrices } from '../actions';
import { AdminForm } from '../admin-form';

type Row = { id: string; name: string; detail: string; thb: string; usd: string; startingAt: boolean; active: boolean; isNew: boolean };

type Keyed = Row & { key: string };
const withKey = (r: Row): Keyed => ({ ...r, key: crypto.randomUUID() });
const blank = (): Keyed => withKey({ id: '', name: '', detail: '', thb: '', usd: '', startingAt: false, active: true, isNew: true });

/** Rows are posted in order (getAll); checkboxes post the row index. */
export function PricesEditor({ initial }: { initial: Row[] }) {
  const [rows, setRows] = useState(() => initial.map(withKey));
  const move = (i: number, d: -1 | 1) =>
    setRows((r) => {
      const j = i + d;
      if (j < 0 || j >= r.length) return r;
      const next = [...r];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  return (
    <AdminForm action={savePrices} submit="บันทึกราคา">
      <div className="flex flex-col gap-3">
        {rows.map((r, i) => (
          <fieldset key={r.key} className={`${ui.card} grid gap-3 sm:grid-cols-6`}>
            <legend className="sr-only">แถว {i + 1}</legend>
            <label className={`${ui.label} sm:col-span-2`}>
              id (ภาษาอังกฤษ)
              <input name="id" defaultValue={r.id} readOnly={!r.isNew} pattern="[a-z0-9-]{1,40}" required className={ui.input} />
            </label>
            <label className={`${ui.label} sm:col-span-2`}>
              ชื่อ
              <input name="name" defaultValue={r.name} maxLength={60} required className={ui.input} />
            </label>
            <label className={ui.label}>
              บาท
              <input name="thb" defaultValue={r.thb} inputMode="decimal" required className={ui.input} />
            </label>
            <label className={ui.label}>
              USD
              <input name="usd" defaultValue={r.usd} inputMode="decimal" placeholder="ว่าง = เร็ว ๆ นี้" className={ui.input} />
            </label>
            <label className={`${ui.label} sm:col-span-4`}>
              รายละเอียด
              <input name="detail" defaultValue={r.detail} maxLength={200} className={ui.input} />
            </label>
            <div className="flex flex-wrap items-end gap-3 text-sm sm:col-span-2">
              <label className="flex items-center gap-1">
                <input type="checkbox" name="startingAt" value={i} defaultChecked={r.startingAt} /> ราคาเริ่มต้น (+)
              </label>
              <label className="flex items-center gap-1">
                <input type="checkbox" name="active" value={i} defaultChecked={r.active} /> แสดง
              </label>
              <button type="button" onClick={() => move(i, -1)} aria-label="เลื่อนขึ้น" className="px-1">↑</button>
              <button type="button" onClick={() => move(i, 1)} aria-label="เลื่อนลง" className="px-1">↓</button>
            </div>
          </fieldset>
        ))}
      </div>
      <button type="button" onClick={() => setRows((r) => [...r, blank()])} className={ui.buttonGhost}>
        + เพิ่มแบบงาน
      </button>
    </AdminForm>
  );
}
