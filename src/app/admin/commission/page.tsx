import { ui } from '@/components/ui';
import { getContent } from '@/server/content';
import { getDb } from '@/server/db';
import { requireAdmin } from '@/server/session';
import { saveContentAction } from '../actions';
import { AdminForm } from '../admin-form';
import { PricesEditor } from './prices-editor';

const num = (name: string, label: string, value: number, min: number, max: number) => (
  <label className={ui.label}>
    {label}
    <input name={name} type="number" defaultValue={value} min={min} max={max} required className={ui.input} />
  </label>
);

export default async function AdminCommission() {
  await requireAdmin();
  const db = getDb();
  const [t, types] = await Promise.all([
    getContent(db, 'commission'),
    db.commissionType.findMany({ orderBy: [{ active: 'desc' }, { sortOrder: 'asc' }] }),
  ]);

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-4">
        <h1 className="text-2xl font-medium">ราคา</h1>
        <p className="text-sm text-ink-muted">
          ราคาที่แก้จะใช้กับงานใหม่เท่านั้น งานเก่าเก็บราคาตอนจ้างไว้แล้ว · ไม่ติ๊ก &quot;แสดง&quot; = ซ่อนจากหน้าเว็บและฟอร์ม
        </p>
        <PricesEditor
          initial={types.map((r) => ({
            id: r.id,
            name: r.name,
            detail: r.detail,
            thb: String(r.priceThbMinor / 100),
            usd: r.priceUsdMinor == null ? '' : String(r.priceUsdMinor / 100),
            startingAt: r.startingAt,
            active: r.active,
            isNew: false,
          }))}
        />
      </section>

      <section className="flex max-w-2xl flex-col gap-4">
        <h2 className="text-xl font-medium">เงื่อนไขและขั้นตอน</h2>
        <AdminForm action={saveContentAction.bind(null, 'commission')}>
          <label className={ui.label}>
            ข้อความใต้หัวข้อ
            <textarea name="intro" defaultValue={t.intro} rows={3} maxLength={600} required className={ui.input} />
          </label>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {num('commercialMultiplier', 'คูณเชิงพาณิชย์ (×)', t.commercialMultiplier, 1, 10)}
            {num('depositPercent', 'มัดจำ (%)', t.depositPercent, 0, 100)}
            {num('deliveryDaysMin', 'วันส่งงาน (ต่ำสุด)', t.deliveryDaysMin, 1, 365)}
            {num('deliveryDaysMax', 'วันส่งงาน (สูงสุด)', t.deliveryDaysMax, 1, 365)}
            {num('outputWidth', 'ไฟล์กว้าง (px)', t.outputWidth, 100, 20000)}
            {num('outputHeight', 'ไฟล์สูง (px)', t.outputHeight, 100, 20000)}
          </div>
          <label className={ui.label}>
            ขั้นตอนการจ้าง (1 บรรทัด = 1 ขั้น)
            <textarea name="steps" defaultValue={t.steps.join('\n')} rows={5} required className={ui.input} />
          </label>
        </AdminForm>
      </section>
    </div>
  );
}
