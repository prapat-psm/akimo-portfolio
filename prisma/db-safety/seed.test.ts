import { describe, expect, it, vi } from 'vitest';
import { commissionTypes } from '../../src/content/commissions';
import { buildCommissionTypeRows, seed } from '../seed-data';

const fakeDb = () => ({
  commissionType: { upsert: vi.fn().mockResolvedValue({}) },
  setting: { upsert: vi.fn().mockResolvedValue({}) },
});

describe('buildCommissionTypeRows', () => {
  it('turns the real price list into valid rows (satang, ordered)', () => {
    const rows = buildCommissionTypeRows(commissionTypes);
    expect(rows).toHaveLength(commissionTypes.length);
    expect(rows[0]).toMatchObject({ id: 'close-up', priceThbMinor: 150000, sortOrder: 0 });
    expect(rows.map((r) => r.sortOrder)).toEqual(rows.map((_, i) => i));
  });

  it('refuses bad data before writing anything', () => {
    const base = commissionTypes[0];
    expect(() => buildCommissionTypeRows([base, base])).toThrow(/duplicate/);
    expect(() => buildCommissionTypeRows([{ ...base, id: 'Bad Id' }])).toThrow(/invalid id/);
    expect(() => buildCommissionTypeRows([{ ...base, thb: { amountMinor: 15.5, currency: 'THB' } }])).toThrow(/THB/);
    expect(() => buildCommissionTypeRows([{ ...base, thb: { amountMinor: -1, currency: 'THB' } }])).toThrow(/THB/);
    expect(() => buildCommissionTypeRows([{ ...base, usd: { amountMinor: 100, currency: 'THB' } }])).toThrow(/USD/);
  });
});

describe('seed', () => {
  it('only upserts (never deletes) and is safe to run twice', async () => {
    const db = fakeDb();
    await seed(db, commissionTypes);
    await seed(db, commissionTypes);
    expect(db.commissionType.upsert).toHaveBeenCalledTimes(commissionTypes.length * 2);
    expect(Object.keys(db)).toEqual(['commissionType', 'setting']); // no delete API is even passed in
  });

  it('creates settings closed and never changes an existing settings row', async () => {
    const db = fakeDb();
    await seed(db, commissionTypes);
    expect(db.setting.upsert).toHaveBeenCalledWith({ where: { id: 1 }, create: { id: 1 }, update: {} });
  });

  it('writes nothing when the data is bad', async () => {
    const db = fakeDb();
    await expect(seed(db, [commissionTypes[0], commissionTypes[0]])).rejects.toThrow();
    expect(db.commissionType.upsert).not.toHaveBeenCalled();
  });
});
