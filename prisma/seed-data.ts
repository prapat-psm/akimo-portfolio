import type { CommissionType } from '../src/content/commissions';

export type CommissionTypeRow = {
  id: string;
  name: string;
  detail: string;
  priceThbMinor: number;
  priceUsdMinor: number | null;
  startingAt: boolean;
  sortOrder: number;
};

const isMinor = (n: number) => Number.isSafeInteger(n) && n >= 0;

/** Turns the price list into DB rows and refuses bad data before anything is written. */
export function buildCommissionTypeRows(types: CommissionType[]): CommissionTypeRow[] {
  const ids = new Set<string>();
  return types.map((c, i) => {
    if (!/^[a-z0-9-]+$/.test(c.id)) throw new Error(`invalid id: ${c.id}`);
    if (ids.has(c.id)) throw new Error(`duplicate id: ${c.id}`);
    ids.add(c.id);
    if (c.thb.currency !== 'THB' || !isMinor(c.thb.amountMinor)) throw new Error(`invalid THB price: ${c.id}`);
    if (c.usd && (c.usd.currency !== 'USD' || !isMinor(c.usd.amountMinor))) throw new Error(`invalid USD price: ${c.id}`);
    return {
      id: c.id,
      name: c.name,
      detail: c.detail,
      priceThbMinor: c.thb.amountMinor,
      priceUsdMinor: c.usd?.amountMinor ?? null,
      startingAt: c.startingAt ?? false,
      sortOrder: i,
    };
  });
}

type SeedDb = {
  commissionType: { upsert(args: { where: { id: string }; create: CommissionTypeRow; update: Omit<CommissionTypeRow, 'id'> }): Promise<unknown> };
  setting: { upsert(args: { where: { id: 1 }; create: { id: 1 }; update: Record<string, never> }): Promise<unknown> };
};

/**
 * Safe to run any number of times: only upserts, never deletes.
 * The settings row is created closed and an existing one is left alone,
 * so re-seeding never reopens (or closes) commissions.
 */
export async function seed(db: SeedDb, types: CommissionType[]): Promise<number> {
  const rows = buildCommissionTypeRows(types);
  for (const { id, ...data } of rows) {
    await db.commissionType.upsert({ where: { id }, create: { id, ...data }, update: data });
  }
  await db.setting.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
  return rows.length;
}
