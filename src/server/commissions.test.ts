import { describe, expect, it, vi } from 'vitest';
import { getCommissionTypes, isCommissionOpen } from './commissions';

function fakeDb(opts: { types?: unknown[]; setting?: { commissionsOpen: boolean } | null }) {
  return {
    commissionType: { findMany: vi.fn().mockResolvedValue(opts.types ?? []) },
    setting: { findUnique: vi.fn().mockResolvedValue(opts.setting ?? null) },
  } as unknown as Parameters<typeof getCommissionTypes>[0];
}

describe('getCommissionTypes', () => {
  it('maps rows to Money and only asks for active rows in order', async () => {
    const db = fakeDb({
      types: [
        { id: 'bust-up', name: 'Bust Up', detail: 'd', priceThbMinor: 200000, priceUsdMinor: null, startingAt: false },
        { id: 'background', name: 'Background', detail: 'd', priceThbMinor: 130000, priceUsdMinor: 4550, startingAt: true },
      ],
    });

    const result = await getCommissionTypes(db);

    expect(result).toEqual([
      { id: 'bust-up', name: 'Bust Up', detail: 'd', thb: { amountMinor: 200000, currency: 'THB' }, usd: null },
      {
        id: 'background',
        name: 'Background',
        detail: 'd',
        thb: { amountMinor: 130000, currency: 'THB' },
        usd: { amountMinor: 4550, currency: 'USD' },
        startingAt: true,
      },
    ]);
    expect(db.commissionType.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { active: true }, orderBy: { sortOrder: 'asc' } }),
    );
  });
});

describe('isCommissionOpen', () => {
  it('is false when the settings row is missing', async () => {
    expect(await isCommissionOpen(fakeDb({ setting: null }))).toBe(false);
  });

  it('reads the flag', async () => {
    expect(await isCommissionOpen(fakeDb({ setting: { commissionsOpen: true } }))).toBe(true);
  });
});
