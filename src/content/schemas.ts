import { z } from 'zod';
import { commissionTerms } from './commissions';
import { socialLinks } from './links';

/**
 * Editable page text. Each key is one row in the `page_contents` table.
 * The admin form saves through these schemas, and the site reads through them too,
 * so a bad row can never break a page: it falls back to the defaults below.
 */

const text = (max: number) => z.string().trim().min(1, 'ห้ามว่าง').max(max, `ยาวเกิน ${max} ตัวอักษร`);
const httpsUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => /^https:\/\/[^\s]+$/.test(v), 'ต้องเป็นลิงก์ https://');

export const homeSchema = z.object({
  eyebrow: text(60),
  title: text(120),
  intro: text(600),
});

export const commissionSchema = z
  .object({
    intro: text(600),
    commercialMultiplier: z.coerce.number().int().min(1).max(10),
    depositPercent: z.coerce.number().int().min(0).max(100),
    deliveryDaysMin: z.coerce.number().int().min(1).max(365),
    deliveryDaysMax: z.coerce.number().int().min(1).max(365),
    outputWidth: z.coerce.number().int().min(100).max(20000),
    outputHeight: z.coerce.number().int().min(100).max(20000),
    steps: z.array(text(200)).min(1).max(10),
  })
  .refine((v) => v.deliveryDaysMin <= v.deliveryDaysMax, {
    message: 'วันต่ำสุดต้องไม่เกินวันสูงสุด',
    path: ['deliveryDaysMax'],
  });

export const tosSchema = z.object({
  items: z.array(z.object({ title: text(80), body: text(2000) })).min(1).max(30),
});

export const privacySchema = z.object({
  paragraphs: z.array(text(2000)).min(1).max(30),
});

export const linkSchema = z.object({
  id: z.string().trim().regex(/^[a-z0-9-]{1,30}$/, 'ใช้ a-z 0-9 และ - เท่านั้น'),
  label: text(40),
  handle: text(60),
  href: httpsUrl.nullable(),
  primary: z.boolean(),
});

export const linksSchema = z.object({
  items: z
    .array(linkSchema)
    .max(20)
    .refine((items) => new Set(items.map((l) => l.id)).size === items.length, 'id ซ้ำกัน')
    .refine((items) => items.filter((l) => l.primary).length <= 1, 'ปุ่มหลักได้แค่ 1 ลิงก์'),
});

export const contentSchemas = {
  home: homeSchema,
  commission: commissionSchema,
  tos: tosSchema,
  privacy: privacySchema,
  links: linksSchema,
} as const;

export type ContentKey = keyof typeof contentSchemas;
export type ContentOf<K extends ContentKey> = z.infer<(typeof contentSchemas)[K]>;
export const CONTENT_KEYS = Object.keys(contentSchemas) as ContentKey[];

/** What every page shows until an admin saves something. Same text as phase 1. */
export const contentDefaults: { [K in ContentKey]: ContentOf<K> } = {
  home: {
    eyebrow: 'Illustration commission',
    title: 'Akimo รับวาดภาพตัวละครตามสั่ง',
    intro: 'ดูผลงาน ราคา และเงื่อนไขได้ในเว็บนี้',
  },
  commission: {
    intro: 'ราคาต่อ 1 ตัวละคร',
    commercialMultiplier: commissionTerms.commercialMultiplier,
    depositPercent: commissionTerms.depositPercent,
    deliveryDaysMin: commissionTerms.deliveryDays.min,
    deliveryDaysMax: commissionTerms.deliveryDays.max,
    outputWidth: commissionTerms.output.width,
    outputHeight: commissionTerms.output.height,
    steps: [
      'ส่งรายละเอียดงานผ่านฟอร์มในเว็บ หรือ VGen',
      'Akimo ส่ง rough sketch ให้ดู',
      `โอนมัดจำ ${commissionTerms.depositPercent}% แล้วเริ่มลงสี`,
      `ชำระส่วนที่เหลือ แล้วรับไฟล์ ${commissionTerms.output.width}×${commissionTerms.output.height} px`,
    ],
  },
  tos: {
    items: [
      { title: 'การใช้งาน', body: `งานส่วนตัวใช้ราคาปกติ งานเชิงพาณิชย์คิดราคา ×${commissionTerms.commercialMultiplier}` },
      {
        title: 'การชำระเงิน',
        body: `มัดจำ ${commissionTerms.depositPercent}% หลังได้ดู rough sketch และชำระส่วนที่เหลือก่อนรับไฟล์เต็ม`,
      },
      {
        title: 'ระยะเวลา',
        body: `ประมาณ ${commissionTerms.deliveryDays.min}–${commissionTerms.deliveryDays.max} วันหลังได้รับมัดจำ`,
      },
      { title: 'ไฟล์ที่ได้รับ', body: `ขนาด ${commissionTerms.output.width}×${commissionTerms.output.height} px` },
      // TODO(akimo): replace with the cancellation / deposit refund text from the original TOS.
      { title: 'การยกเลิกและคืนมัดจำ', body: 'กรุณาสอบถาม Akimo ก่อนจ้างงาน' },
    ],
  },
  privacy: {
    // TODO(akimo): full PDPA text before bookings go live.
    paragraphs: [
      'เมื่อสมัครสมาชิกหรือส่งฟอร์มจ้างงาน เราเก็บชื่อ นามสกุล อีเมล และรายละเอียดงานที่คุณส่ง เพื่อใช้ติดต่อและทำงานที่จ้างเท่านั้น',
      'ฟอร์มใช้ Cloudflare Turnstile เพื่อกันสแปม ผู้ให้บริการโฮสติ้ง (Cloudflare) และฐานข้อมูล (Neon) อาจบันทึกข้อมูลทางเทคนิค เช่น IP address เพื่อความปลอดภัยของระบบ',
      'ขอลบบัญชีหรือแก้ไขข้อมูลได้โดยติดต่อ Akimo',
    ],
  },
  links: {
    items: socialLinks.map((l) => ({ id: l.id, label: l.label, handle: l.handle, href: l.href, primary: !!l.primary })),
  },
};

/** Parse stored JSON for `key`; anything invalid (or missing) gives the defaults. */
export function parseContent<K extends ContentKey>(key: K, data: unknown): ContentOf<K> {
  const parsed = contentSchemas[key].safeParse(data);
  return parsed.success ? (parsed.data as ContentOf<K>) : contentDefaults[key];
}
