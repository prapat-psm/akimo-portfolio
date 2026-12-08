'use client';

import { useState, type ReactNode } from 'react';
import { ui } from '@/components/ui';

/** A list of form rows that can be added, removed and reordered. Stable keys keep typed text when rows move. */
export function Rows<T>({
  initial,
  blank,
  render,
  addLabel,
}: {
  initial: T[];
  blank: () => T;
  render: (row: T, index: number) => ReactNode;
  addLabel: string;
}) {
  const [rows, setRows] = useState(() => initial.map((value) => ({ key: crypto.randomUUID(), value })));
  const move = (i: number, d: -1 | 1) =>
    setRows((r) => {
      const j = i + d;
      if (j < 0 || j >= r.length) return r;
      const next = [...r];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  return (
    <div className="flex flex-col gap-3">
      {rows.map((r, i) => (
        <fieldset key={r.key} className={`${ui.card} flex flex-col gap-3`}>
          <legend className="sr-only">แถว {i + 1}</legend>
          {render(r.value, i)}
          <div className="flex gap-3 text-sm">
            <button type="button" onClick={() => move(i, -1)} aria-label="เลื่อนขึ้น">↑</button>
            <button type="button" onClick={() => move(i, 1)} aria-label="เลื่อนลง">↓</button>
            <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} className="text-red-800">
              ลบ
            </button>
          </div>
        </fieldset>
      ))}
      <button
        type="button"
        onClick={() => setRows((r) => [...r, { key: crypto.randomUUID(), value: blank() }])}
        className={ui.buttonGhost}
      >
        {addLabel}
      </button>
    </div>
  );
}
