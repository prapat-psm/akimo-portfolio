import { describe, expect, it, vi } from 'vitest';
import { getBookingForViewer } from './bookings';

const row = { id: 'b1', queueNo: 7, userId: 'owner' };

function db(found: unknown = row) {
  return { booking: { findUnique: vi.fn().mockResolvedValue(found) } } as unknown as Parameters<typeof getBookingForViewer>[0] & {
    booking: { findUnique: ReturnType<typeof vi.fn> };
  };
}

describe('getBookingForViewer', () => {
  it('returns the booking to its owner', async () => {
    expect(await getBookingForViewer(db(), 7, { id: 'owner', isAdmin: false })).toBe(row);
  });
  it('returns any booking to an admin', async () => {
    expect(await getBookingForViewer(db(), 7, { id: 'akimo', isAdmin: true })).toBe(row);
  });
  it('hides other people’s bookings', async () => {
    expect(await getBookingForViewer(db(), 7, { id: 'someone-else', isAdmin: false })).toBeNull();
  });
  it('hides VGen imports without an owner from clients', async () => {
    expect(await getBookingForViewer(db({ ...row, userId: null }), 7, { id: 'x', isAdmin: false })).toBeNull();
  });
  it('rejects bad queue numbers without querying', async () => {
    const d = db();
    for (const n of [0, -1, 1.5, Number.NaN]) expect(await getBookingForViewer(d, n, { id: 'owner', isAdmin: true })).toBeNull();
    expect(d.booking.findUnique).not.toHaveBeenCalled();
  });
  it('returns null when the queue number does not exist', async () => {
    expect(await getBookingForViewer(db(null), 99, { id: 'owner', isAdmin: true })).toBeNull();
  });
});
