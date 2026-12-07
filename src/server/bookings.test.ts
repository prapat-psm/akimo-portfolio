import { describe, expect, it, vi } from 'vitest';
import { bookingInputFromForm, bookingInputSchema, bookingTotal, createBooking, DAILY_BOOKING_LIMIT } from './bookings';

const KEY = '7d3f6c1e-2b4a-4c8d-9e0f-1a2b3c4d5e6f';
const input = { commissionTypeId: 'bust-up', commercial: true, brief: 'x'.repeat(30), acceptTos: true as const, idempotencyKey: KEY };
const user = { id: 'u1', firstName: 'Somchai', lastName: 'Jaidee', email: 's@example.com' };
const ctx = { user, commercialMultiplier: 2, tosVersion: '2026-12-08T00:00:00.000Z', now: new Date('2026-12-08T12:00:00Z') };

function fakeDb(opts: { open?: boolean; type?: unknown; dup?: unknown; recent?: number; createError?: unknown } = {}) {
  const findUnique = vi.fn().mockResolvedValueOnce(opts.dup ?? null);
  return {
    setting: { findUnique: vi.fn().mockResolvedValue(opts.open === false ? { commissionsOpen: false } : { commissionsOpen: true }) },
    commissionType: {
      findFirst: vi.fn().mockResolvedValue(
        opts.type === undefined ? { id: 'bust-up', name: 'Bust Up', priceThbMinor: 200000 } : opts.type,
      ),
    },
    booking: {
      findUnique,
      count: vi.fn().mockResolvedValue(opts.recent ?? 0),
      create: opts.createError
        ? vi.fn().mockRejectedValue(opts.createError)
        : vi.fn().mockResolvedValue({ id: 'b1', queueNo: 7 }),
    },
  } as unknown as Parameters<typeof createBooking>[0] & {
    booking: Record<string, ReturnType<typeof vi.fn>>;
    commissionType: Record<string, ReturnType<typeof vi.fn>>;
  };
}

describe('bookingInputSchema', () => {
  it('reads checkboxes from FormData and requires TOS consent', () => {
    const form = new FormData();
    form.set('commissionTypeId', 'bust-up');
    form.set('brief', 'x'.repeat(30));
    form.set('idempotencyKey', KEY);
    const noTos = bookingInputSchema.safeParse(bookingInputFromForm(form));
    expect(noTos.success).toBe(false);
    form.set('acceptTos', 'on');
    form.set('commercial', 'on');
    expect(bookingInputSchema.parse(bookingInputFromForm(form))).toMatchObject({ commercial: true, acceptTos: true });
  });

  it('rejects a short brief and a bad type id', () => {
    expect(bookingInputSchema.safeParse({ ...input, brief: 'short' }).success).toBe(false);
    expect(bookingInputSchema.safeParse({ ...input, commissionTypeId: "x'; drop" }).success).toBe(false);
  });
});

describe('bookingTotal', () => {
  it('multiplies only commercial work, in satang', () => {
    expect(bookingTotal(200000, 1, false, 2)).toBe(200000);
    expect(bookingTotal(200000, 1, true, 2)).toBe(400000);
  });
});

describe('createBooking', () => {
  it('copies name and price from the database (never from the form)', async () => {
    const db = fakeDb();
    expect(await createBooking(db, input, ctx)).toEqual({ ok: true, bookingId: 'b1', queueNo: 7, duplicate: false });
    expect(db.booking.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'u1',
          clientName: 'Somchai Jaidee',
          commissionName: 'Bust Up',
          unitPriceThbMinor: 200000,
          totalThbMinor: 400000,
          tosVersion: ctx.tosVersion,
          source: 'WEB',
        }),
      }),
    );
    expect(db.commissionType.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'bust-up', active: true } }));
  });

  it('refuses when commissions are closed', async () => {
    const db = fakeDb({ open: false });
    expect(await createBooking(db, input, ctx)).toEqual({ ok: false, error: 'CLOSED' });
    expect(db.booking.create).not.toHaveBeenCalled();
  });

  it('refuses an inactive or unknown type', async () => {
    expect(await createBooking(fakeDb({ type: null }), input, ctx)).toEqual({ ok: false, error: 'UNKNOWN_TYPE' });
  });

  it(`allows ${DAILY_BOOKING_LIMIT} bookings per user per day`, async () => {
    expect(await createBooking(fakeDb({ recent: DAILY_BOOKING_LIMIT }), input, ctx)).toEqual({ ok: false, error: 'DAILY_LIMIT' });
  });

  it('returns the first booking on a double submit with the same key', async () => {
    const db = fakeDb({ dup: { id: 'b0', queueNo: 3, userId: 'u1' } });
    expect(await createBooking(db, input, ctx)).toEqual({ ok: true, bookingId: 'b0', queueNo: 3, duplicate: true });
    expect(db.booking.create).not.toHaveBeenCalled();
  });

  it("never returns someone else's booking for a reused key", async () => {
    const db = fakeDb({ dup: { id: 'b0', queueNo: 3, userId: 'other' } });
    expect((await createBooking(db, input, ctx)).ok).toBe(false);
  });

  it('handles the race where two submits hit the unique index together', async () => {
    const db = fakeDb({ createError: Object.assign(new Error('unique'), { code: 'P2002' }) });
    (db.booking.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ id: 'b9', queueNo: 9, userId: 'u1' });
    expect(await createBooking(db, input, ctx)).toEqual({ ok: true, bookingId: 'b9', queueNo: 9, duplicate: true });
  });
});
