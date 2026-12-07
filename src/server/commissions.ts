import type { CommissionType } from '@/content/commissions';
import type { Db } from './db';

type CommissionDb = Pick<Db, 'commissionType' | 'setting'>;

/** Active price list, in display order, in the same shape the UI already uses. */
export async function getCommissionTypes(db: CommissionDb): Promise<CommissionType[]> {
  const rows = await db.commissionType.findMany({
    where: { active: true },
    orderBy: { sortOrder: 'asc' },
    select: { id: true, name: true, detail: true, priceThbMinor: true, priceUsdMinor: true, startingAt: true },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    detail: r.detail,
    thb: { amountMinor: r.priceThbMinor, currency: 'THB' },
    usd: r.priceUsdMinor == null ? null : { amountMinor: r.priceUsdMinor, currency: 'USD' },
    ...(r.startingAt ? { startingAt: true } : {}),
  }));
}

/** Commissions are closed unless the settings row says open (safe default). */
export async function isCommissionOpen(db: CommissionDb): Promise<boolean> {
  const row = await db.setting.findUnique({ where: { id: 1 }, select: { commissionsOpen: true } });
  return row?.commissionsOpen ?? false;
}
