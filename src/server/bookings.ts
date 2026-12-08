import { z } from 'zod';
import type { Db } from './db';

/** At most this many web bookings per user in 24 hours (on top of the per-minute rate limit). */
export const DAILY_BOOKING_LIMIT = 3;

export const bookingInputSchema = z.object({
  commissionTypeId: z.string().trim().regex(/^[a-z0-9-]{1,40}$/, 'เลือกประเภทงาน'),
  commercial: z.boolean(),
  brief: z
    .string()
    .trim()
    .min(20, 'เล่ารายละเอียดงานอย่างน้อย 20 ตัวอักษร')
    .max(4000, 'รายละเอียดยาวเกิน 4000 ตัวอักษร'),
  acceptTos: z.literal(true, 'กรุณายอมรับเงื่อนไขการจ้าง'),
  idempotencyKey: z.uuid('ฟอร์มไม่ถูกต้อง กรุณาโหลดหน้าใหม่'),
});

export type BookingInput = z.infer<typeof bookingInputSchema>;

/** FormData → plain object for the schema (checkboxes send "on" or nothing). */
export function bookingInputFromForm(form: FormData) {
  return {
    commissionTypeId: form.get('commissionTypeId'),
    commercial: form.get('commercial') === 'on',
    brief: form.get('brief'),
    acceptTos: form.get('acceptTos') === 'on',
    idempotencyKey: form.get('idempotencyKey'),
  };
}

/** Unit price × characters, ×multiplier for commercial use. Integer satang, no floats. */
export function bookingTotal(unitPriceThbMinor: number, characters: number, commercial: boolean, multiplier: number) {
  return unitPriceThbMinor * characters * (commercial ? multiplier : 1);
}

export type BookingUser = { id: string; firstName: string; lastName: string; email: string };

export type CreateBookingResult =
  | { ok: true; bookingId: string; queueNo: number; duplicate: boolean }
  | { ok: false; error: 'CLOSED' | 'UNKNOWN_TYPE' | 'DAILY_LIMIT' };

type BookingDb = Pick<Db, 'booking' | 'commissionType' | 'setting'>;

/**
 * Create a web booking. Re-checks everything on the server: open/closed, the type is
 * active, the price comes from the database (never from the form) and is copied onto
 * the booking, so later price edits never change this job.
 */
export async function createBooking(
  db: BookingDb,
  input: BookingInput,
  ctx: { user: BookingUser; commercialMultiplier: number; tosVersion: string; now?: Date },
): Promise<CreateBookingResult> {
  // Same key again (double click, retry after a slow network): return the first booking.
  const dup = await db.booking.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    select: { id: true, queueNo: true, userId: true },
  });
  if (dup && dup.userId === ctx.user.id) return { ok: true, bookingId: dup.id, queueNo: dup.queueNo, duplicate: true };
  if (dup) return { ok: false, error: 'UNKNOWN_TYPE' }; // someone else's key: never reveal it

  const setting = await db.setting.findUnique({ where: { id: 1 }, select: { commissionsOpen: true } });
  if (!setting?.commissionsOpen) return { ok: false, error: 'CLOSED' };

  const type = await db.commissionType.findFirst({
    where: { id: input.commissionTypeId, active: true },
    select: { id: true, name: true, priceThbMinor: true },
  });
  if (!type) return { ok: false, error: 'UNKNOWN_TYPE' };

  const now = ctx.now ?? new Date();
  const recent = await db.booking.count({
    where: { userId: ctx.user.id, source: 'WEB', createdAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) } },
  });
  if (recent >= DAILY_BOOKING_LIMIT) return { ok: false, error: 'DAILY_LIMIT' };

  const characters = 1; // per-character pricing is still an open question for Akimo
  const create = db.booking.create({
    data: {
      userId: ctx.user.id,
      clientName: `${ctx.user.firstName} ${ctx.user.lastName}`.trim(),
      clientEmail: ctx.user.email,
      commissionTypeId: type.id,
      commissionName: type.name,
      unitPriceThbMinor: type.priceThbMinor,
      characters,
      commercial: input.commercial,
      totalThbMinor: bookingTotal(type.priceThbMinor, characters, input.commercial, ctx.commercialMultiplier),
      brief: input.brief,
      idempotencyKey: input.idempotencyKey,
      tosVersion: ctx.tosVersion,
      source: 'WEB',
    },
    select: { id: true, queueNo: true },
  });
  try {
    const booking = await create;
    return { ok: true, bookingId: booking.id, queueNo: booking.queueNo, duplicate: false };
  } catch (e) {
    // Two submits with the same key at the same moment: the unique index lets one win.
    if ((e as { code?: string }).code !== 'P2002') throw e;
    const winner = await db.booking.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      select: { id: true, queueNo: true, userId: true },
    });
    if (!winner || winner.userId !== ctx.user.id) throw e;
    return { ok: true, bookingId: winner.id, queueNo: winner.queueNo, duplicate: true };
  }
}

/** What the booking detail page shows. */
export const bookingDetailSelect = {
  id: true,
  queueNo: true,
  userId: true,
  clientName: true,
  clientEmail: true,
  commissionName: true,
  unitPriceThbMinor: true,
  characters: true,
  commercial: true,
  totalThbMinor: true,
  finalPriceThbMinor: true,
  brief: true,
  status: true,
  source: true,
  createdAt: true,
  updatedAt: true,
  payments: {
    orderBy: { createdAt: 'asc' },
    select: { id: true, type: true, amountThbMinor: true, status: true, createdAt: true, verifiedAt: true },
  },
} as const;

/**
 * One booking for the person looking at it: its owner, or an admin. Anyone else gets
 * null (the page answers 404, so queue numbers cannot be probed).
 */
export async function getBookingForViewer(
  db: Pick<Db, 'booking'>,
  queueNo: number,
  viewer: { id: string; isAdmin: boolean },
) {
  if (!Number.isSafeInteger(queueNo) || queueNo < 1) return null;
  const booking = await db.booking.findUnique({ where: { queueNo }, select: bookingDetailSelect });
  if (!booking) return null;
  if (!viewer.isAdmin && booking.userId !== viewer.id) return null;
  return booking;
}
