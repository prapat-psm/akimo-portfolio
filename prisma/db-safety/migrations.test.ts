import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIR = join(process.cwd(), 'prisma/migrations');
const migrations = readdirSync(DIR).filter((f) => statSync(join(DIR, f)).isDirectory()).sort();

/** SQL that can lose data. Allowed only with a reviewed marker comment in the file. */
const DESTRUCTIVE: [string, RegExp][] = [
  ['DROP TABLE', /\bDROP\s+TABLE\b/i],
  ['DROP COLUMN', /\bDROP\s+COLUMN\b/i],
  ['DROP SCHEMA', /\bDROP\s+SCHEMA\b/i],
  ['DROP TYPE', /\bDROP\s+TYPE\b/i],
  ['TRUNCATE', /\bTRUNCATE\b/i],
  ['DELETE without WHERE', /\bDELETE\s+FROM\s+[^;]*?(?<!WHERE[^;]*);/i],
  ['UPDATE without WHERE', /\bUPDATE\s+"?\w+"?\s+SET\s+(?![^;]*\bWHERE\b)[^;]*;/i],
  ['column type change', /\bALTER\s+COLUMN\s+"?\w+"?\s+(SET\s+DATA\s+)?TYPE\b/i],
];
const MARKER = /^--\s*safe-destructive:\s*\S.+$/m;

/** Strip comments so a commented-out DROP does not count. */
const sqlOf = (name: string) =>
  readFileSync(join(DIR, name, 'migration.sql'), 'utf8').replace(/--.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');

export function findDestructive(sql: string): string[] {
  return DESTRUCTIVE.filter(([, re]) => re.test(sql)).map(([label]) => label);
}

describe('migration files', () => {
  it('exist and use the Prisma folder naming', () => {
    expect(migrations.length).toBeGreaterThan(0);
    for (const m of migrations) {
      expect(m).toMatch(/^\d{14}_[a-z0-9_]+$/);
      expect(() => statSync(join(DIR, m, 'migration.sql'))).not.toThrow();
    }
  });

  it('are locked to postgresql', () => {
    expect(readFileSync(join(DIR, 'migration_lock.toml'), 'utf8')).toMatch(/provider\s*=\s*"postgresql"/);
  });

  it.each(migrations)('%s has no data-losing SQL (or a reviewed safe-destructive note)', (m) => {
    const raw = readFileSync(join(DIR, m, 'migration.sql'), 'utf8');
    const found = findDestructive(sqlOf(m));
    if (found.length && !MARKER.test(raw)) {
      throw new Error(
        `${m} has ${found.join(', ')}. If this is intended, back up first and add a line ` +
          '"-- safe-destructive: <why it is safe>" to migration.sql.',
      );
    }
  });
});

describe('findDestructive', () => {
  it('catches data-losing SQL', () => {
    expect(findDestructive('DROP TABLE "users";')).toEqual(['DROP TABLE']);
    expect(findDestructive('ALTER TABLE "b" DROP COLUMN "x";')).toEqual(['DROP COLUMN']);
    expect(findDestructive('TRUNCATE "bookings";')).toEqual(['TRUNCATE']);
    expect(findDestructive('DELETE FROM "payments";')).toEqual(['DELETE without WHERE']);
    expect(findDestructive('UPDATE "bookings" SET "status" = \'CANCELLED\';')).toEqual(['UPDATE without WHERE']);
    expect(findDestructive('ALTER TABLE "b" ALTER COLUMN "x" SET DATA TYPE TEXT;')).toEqual(['column type change']);
  });

  it('allows safe SQL', () => {
    expect(findDestructive('CREATE TABLE "x" ("id" TEXT);')).toEqual([]);
    expect(findDestructive('ALTER TABLE "b" ADD COLUMN "note" TEXT;')).toEqual([]);
    expect(findDestructive('DELETE FROM "payments" WHERE "id" = \'1\';')).toEqual([]);
    expect(findDestructive('UPDATE "bookings" SET "x" = 1 WHERE "id" = \'1\';')).toEqual([]);
  });
});
