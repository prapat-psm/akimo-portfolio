'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { Turnstile } from '@/components/turnstile';
import { ui } from '@/components/ui';
import type { CommissionType } from '@/content/commissions';
import { formatMoney } from '@/lib/money';
import { submitBooking, type BookingFormState } from './actions';

export function BookingForm({
  types,
  commercialMultiplier,
  siteKey,
  idempotencyKey,
}: {
  types: CommissionType[];
  commercialMultiplier: number;
  siteKey: string;
  idempotencyKey: string;
}) {
  const [state, action, pending] = useActionState<BookingFormState, FormData>(submitBooking, {});
  const [typeId, setTypeId] = useState(types[0]?.id ?? '');
  const [commercial, setCommercial] = useState(false);
  const type = types.find((t) => t.id === typeId);
  // Shown for information only; the server recomputes the price from the database.
  const estimate = type && {
    amountMinor: type.thb.amountMinor * (commercial ? commercialMultiplier : 1),
    currency: 'THB' as const,
  };
  const err = (name: string) => state.fieldErrors?.[name]?.[0];

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />

      <label className={ui.label}>
        ประเภทงาน
        <select
          name="commissionTypeId"
          value={typeId}
          onChange={(e) => setTypeId(e.target.value)}
          required
          className={ui.input}
        >
          {types.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} · {formatMoney(t.thb, { startingAt: t.startingAt })}
            </option>
          ))}
        </select>
        {err('commissionTypeId') && <span className="text-red-800">{err('commissionTypeId')}</span>}
      </label>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="commercial" checked={commercial} onChange={(e) => setCommercial(e.target.checked)} />
        ใช้เชิงพาณิชย์ (×{commercialMultiplier})
      </label>

      <label className={ui.label}>
        รายละเอียดงาน
        <textarea
          name="brief"
          required
          minLength={20}
          maxLength={4000}
          rows={7}
          placeholder="ตัวละคร ท่าทาง อารมณ์ ลิงก์รูปอ้างอิง ฯลฯ"
          className={ui.input}
        />
        {err('brief') && <span className="text-red-800">{err('brief')}</span>}
      </label>

      {estimate && (
        <p className="text-ink-muted">
          ราคาประมาณ <span className="font-display text-ink">{formatMoney(estimate, { startingAt: type.startingAt })}</span>{' '}
          (Akimo ยืนยันราคาสุดท้ายอีกครั้ง)
        </p>
      )}

      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="acceptTos" required className="mt-1" />
        <span>
          ฉันอ่านและยอมรับ
          <Link href="/tos" target="_blank" className="text-peach-ink underline">เงื่อนไขการจ้าง</Link>
          และ<Link href="/privacy" target="_blank" className="text-peach-ink underline">นโยบายความเป็นส่วนตัว</Link>
        </span>
      </label>
      {err('acceptTos') && <span className="text-sm text-red-800">{err('acceptTos')}</span>}

      <Turnstile key={state.at ?? 0} siteKey={siteKey} action="booking" />

      {state.error && <p role="alert" className={ui.error}>{state.error}</p>}
      <button disabled={pending} className={ui.button}>
        {pending ? 'กำลังส่ง…' : 'ส่งงาน'}
      </button>
    </form>
  );
}
