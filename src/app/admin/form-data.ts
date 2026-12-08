import type { ContentKey } from '@/content/schemas';

/**
 * Turn an admin form into the plain object that the content schema validates.
 * Pure functions (no database), so they are unit tested on their own.
 * Repeated rows use the same field name, read with getAll in order.
 */

const str = (form: FormData, name: string) => {
  const v = form.get(name);
  return typeof v === 'string' ? v : '';
};
const all = (form: FormData, name: string) => form.getAll(name).map((v) => (typeof v === 'string' ? v : ''));

/** One item per non-empty line. */
export const lines = (text: string) =>
  text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

/** Paragraphs are separated by a blank line. */
export const paragraphs = (text: string) =>
  text
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);

export const contentFromForm: { [K in ContentKey]: (form: FormData) => unknown } = {
  home: (f) => ({ eyebrow: str(f, 'eyebrow'), title: str(f, 'title'), intro: str(f, 'intro') }),
  commission: (f) => ({
    intro: str(f, 'intro'),
    commercialMultiplier: str(f, 'commercialMultiplier'),
    depositPercent: str(f, 'depositPercent'),
    deliveryDaysMin: str(f, 'deliveryDaysMin'),
    deliveryDaysMax: str(f, 'deliveryDaysMax'),
    outputWidth: str(f, 'outputWidth'),
    outputHeight: str(f, 'outputHeight'),
    steps: lines(str(f, 'steps')),
  }),
  tos: (f) => {
    const titles = all(f, 'title');
    const bodies = all(f, 'body');
    return {
      items: titles
        .map((title, i) => ({ title, body: bodies[i] ?? '' }))
        .filter((it) => it.title.trim() || it.body.trim()),
    };
  },
  privacy: (f) => ({ paragraphs: paragraphs(str(f, 'paragraphs')) }),
  links: (f) => {
    const ids = all(f, 'id');
    const labels = all(f, 'label');
    const handles = all(f, 'handle');
    const hrefs = all(f, 'href');
    const primary = str(f, 'primary');
    return {
      items: ids
        .map((id, i) => ({
          id: id.trim(),
          label: labels[i] ?? '',
          handle: handles[i] ?? '',
          href: (hrefs[i] ?? '').trim() || null,
          primary: primary === String(i),
        }))
        .filter((l) => l.id || l.label.trim()),
    };
  },
};

/** Baht "1,500" or "1500.50" → 150050 satang. null if empty, NaN-safe. */
export function toMinor(text: string): number | null {
  const clean = text.replace(/[,\s]/g, '');
  if (!clean) return null;
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(clean)) return Number.NaN;
  const [whole, frac = ''] = clean.split('.');
  return Number(whole) * 100 + Number(frac.padEnd(2, '0'));
}

export type PriceRow = {
  id: string;
  name: string;
  detail: string;
  priceThbMinor: number;
  priceUsdMinor: number | null;
  startingAt: boolean;
  active: boolean;
  sortOrder: number;
};

/** Price table rows (one per commission type). Checkboxes send the row index. Returns errors instead of throwing. */
export function pricesFromForm(form: FormData): { ok: true; rows: PriceRow[] } | { ok: false; error: string } {
  const ids = all(form, 'id');
  const names = all(form, 'name');
  const details = all(form, 'detail');
  const thb = all(form, 'thb');
  const usd = all(form, 'usd');
  const starting = new Set(all(form, 'startingAt'));
  const active = new Set(all(form, 'active'));
  const rows: PriceRow[] = [];

  for (const [i, rawId] of ids.entries()) {
    const id = rawId.trim();
    const name = (names[i] ?? '').trim();
    if (!id && !name) continue; // empty "new" row
    if (!/^[a-z0-9-]{1,40}$/.test(id)) return { ok: false, error: `แถว ${i + 1}: id ใช้ a-z 0-9 และ - เท่านั้น` };
    if (!name || name.length > 60) return { ok: false, error: `แถว ${i + 1}: กรอกชื่อ (ไม่เกิน 60 ตัวอักษร)` };
    const detail = (details[i] ?? '').trim();
    if (detail.length > 200) return { ok: false, error: `แถว ${i + 1}: รายละเอียดยาวเกิน 200 ตัวอักษร` };
    const priceThbMinor = toMinor(thb[i] ?? '');
    if (priceThbMinor === null || Number.isNaN(priceThbMinor)) return { ok: false, error: `แถว ${i + 1}: ราคาบาทไม่ถูกต้อง` };
    const priceUsdMinor = toMinor(usd[i] ?? '');
    if (Number.isNaN(priceUsdMinor)) return { ok: false, error: `แถว ${i + 1}: ราคา USD ไม่ถูกต้อง` };
    rows.push({
      id,
      name,
      detail,
      priceThbMinor,
      priceUsdMinor,
      startingAt: starting.has(String(i)),
      active: active.has(String(i)),
      sortOrder: rows.length,
    });
  }
  if (new Set(rows.map((r) => r.id)).size !== rows.length) return { ok: false, error: 'id ซ้ำกัน' };
  return { ok: true, rows };
}
