/** Checks the data `pnpm db:seed` writes, and that the seed can only add or update rows. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { commissionTypes } from '@/content/commissions';

const ROOT = join(__dirname, '..', '..');
const seedSource = readFileSync(join(ROOT, 'prisma', 'seed.ts'), 'utf8');
const INT4_MAX = 2_147_483_647; // Postgres "integer" columns

describe('seed data (src/content/commissions.ts)', () => {
  it('has unique, URL-safe slug ids', () => {
    const ids = commissionTypes.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it.each(commissionTypes)('$id has a name, a detail and THB prices that fit the columns', (c) => {
    expect(c.name.trim()).not.toBe('');
    expect(c.detail.trim()).not.toBe('');
    expect(c.thb.currency).toBe('THB');
    expect(Number.isSafeInteger(c.thb.amountMinor)).toBe(true);
    expect(c.thb.amountMinor).toBeGreaterThan(0);
    expect(c.thb.amountMinor).toBeLessThanOrEqual(INT4_MAX);
    if (c.usd) {
      expect(c.usd.currency).toBe('USD');
      expect(Number.isSafeInteger(c.usd.amountMinor)).toBe(true);
      expect(c.usd.amountMinor).toBeGreaterThan(0);
      expect(c.usd.amountMinor).toBeLessThanOrEqual(INT4_MAX);
    }
  });
});

describe('prisma/seed.ts', () => {
  it('only upserts: it never deletes, truncates or runs raw SQL', () => {
    const forbidden = /\.(delete|deleteMany|\$executeRaw|\$executeRawUnsafe|\$queryRaw|\$queryRawUnsafe)\b|\bTRUNCATE\b|\bDROP\b/;
    expect(seedSource).not.toMatch(forbidden);
    expect(seedSource).toMatch(/\.upsert\(/);
  });

  it('does not reopen commissions: the settings upsert leaves an existing row unchanged', () => {
    expect(seedSource).toMatch(/setting\.upsert\([^;]*update:\s*\{\s*\}\s*\}\)/);
  });

  it('checks the connection string before connecting and redacts errors', () => {
    expect(seedSource).toContain('assertSafeDatabaseUrl(');
    expect(seedSource).toContain('redactDatabaseUrls(');
  });
});
