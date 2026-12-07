/**
 * Offline safety checks for prisma/migrations. Nothing here connects to a database.
 * `pnpm db:migrate` runs these first and refuses to touch the database if one fails.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..', '..');
const MIGRATIONS_DIR = join(ROOT, 'prisma', 'migrations');
const CHECKSUMS_FILE = join(ROOT, 'prisma', 'migration-checksums.json');

const migrations = readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();
const sqlOf = (name: string) => readFileSync(join(MIGRATIONS_DIR, name, 'migration.sql'), 'utf8');
const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');
/** SQL with `-- line` and block comments removed, so comments never trip or hide a check. */
const stripComments = (sql: string) => sql.replace(/\/\*[\s\S]*?\*\//g, '').replace(/--.*$/gm, '');

/** A migration may run one of these only if it says why with `-- allow-destructive: <reason>`. */
const DESTRUCTIVE: [string, RegExp][] = [
  ['DROP TABLE', /\bDROP\s+TABLE\b/i],
  ['DROP COLUMN', /\bDROP\s+COLUMN\b/i],
  ['DROP SCHEMA', /\bDROP\s+SCHEMA\b/i],
  ['DROP TYPE', /\bDROP\s+TYPE\b/i],
  ['DROP DATABASE', /\bDROP\s+DATABASE\b/i],
  ['TRUNCATE', /\bTRUNCATE\b/i],
  ['DELETE FROM', /\bDELETE\s+FROM\b/i],
  ['UPDATE ... SET (data rewrite)', /\bUPDATE\s+"?\w+"?\s+SET\b/i],
  ['ALTER COLUMN ... TYPE', /\bALTER\s+COLUMN\s+"?\w+"?\s+(SET\s+DATA\s+)?TYPE\b/i],
  ['RENAME', /\bRENAME\s+(COLUMN|TO)\b/i],
];

/** Never allowed: these weaken database security or touch schemas this app does not own. */
const FORBIDDEN: [string, RegExp][] = [
  ['GRANT', /\bGRANT\b/i],
  ['REVOKE', /\bREVOKE\b/i],
  ['CREATE/ALTER/DROP ROLE or USER', /\b(CREATE|ALTER|DROP)\s+(ROLE|USER)\b/i],
  ['DISABLE ROW LEVEL SECURITY', /\bDISABLE\s+ROW\s+LEVEL\s+SECURITY\b/i],
  ['SECURITY DEFINER function', /\bSECURITY\s+DEFINER\b/i],
  ['COPY ... PROGRAM', /\bCOPY\b[\s\S]*?\bPROGRAM\b/i],
  ['dblink / foreign server', /\b(dblink|CREATE\s+SERVER|FOREIGN\s+DATA\s+WRAPPER)\b/i],
  ['the neon_auth schema (owned by Neon Auth)', /\bneon_auth\b/i],
  ['a password or secret literal', /\b(PASSWORD|SECRET|API_KEY)\b\s*('|=)/i],
];

describe('migration files', () => {
  it('has at least one migration and a postgresql lock file', () => {
    expect(migrations.length).toBeGreaterThan(0);
    expect(readFileSync(join(MIGRATIONS_DIR, 'migration_lock.toml'), 'utf8')).toMatch(/provider\s*=\s*"postgresql"/);
  });

  it.each(migrations)('%s is named <14-digit timestamp>_<snake_case> and has migration.sql', (name) => {
    expect(name).toMatch(/^\d{14}_[a-z0-9_]+$/);
    expect(existsSync(join(MIGRATIONS_DIR, name, 'migration.sql'))).toBe(true);
  });

  it('has no two migrations with the same timestamp', () => {
    const stamps = migrations.map((m) => m.slice(0, 14));
    expect(new Set(stamps).size).toBe(stamps.length);
  });
});

describe('applied migrations are never edited', () => {
  const recorded: Record<string, string> = JSON.parse(readFileSync(CHECKSUMS_FILE, 'utf8'));

  it.each(migrations)('%s matches prisma/migration-checksums.json', (name) => {
    const actual = sha256(sqlOf(name));
    expect(
      recorded[name],
      `New migration ${name}: review its SQL, then add "${name}": "${actual}" to prisma/migration-checksums.json`,
    ).toBeDefined();
    expect(
      actual,
      `${name}/migration.sql changed after it was recorded. Never edit a migration that may already be applied: ` +
        'revert it and create a new migration with `pnpm db:migrate:dev` instead.',
    ).toBe(recorded[name]);
  });

  it('lists no migration that was deleted from the folder', () => {
    expect(Object.keys(recorded).filter((name) => !migrations.includes(name))).toEqual([]);
  });
});

describe('migration SQL safety', () => {
  it.each(migrations)('%s has no destructive statement unless it is marked allow-destructive', (name) => {
    const raw = sqlOf(name);
    if (/^--\s*allow-destructive:\s*\S.{9,}/m.test(raw)) return; // reason of 10+ chars given
    const sql = stripComments(raw);
    const found = DESTRUCTIVE.filter(([, re]) => re.test(sql)).map(([label]) => label);
    expect(
      found,
      `${name} can lose data. If that is intended, add a line "-- allow-destructive: <why it is safe>" to the file.`,
    ).toEqual([]);
  });

  it.each(migrations)('%s does not change permissions, roles or the neon_auth schema', (name) => {
    const sql = stripComments(sqlOf(name));
    expect(FORBIDDEN.filter(([, re]) => re.test(sql)).map(([label]) => label)).toEqual([]);
  });

  it('the destructive check catches what it should (and not ON DELETE clauses)', () => {
    const hits = (sql: string) => DESTRUCTIVE.filter(([, re]) => re.test(stripComments(sql))).length;
    expect(hits('ALTER TABLE "bookings" DROP COLUMN "brief";')).toBe(1);
    expect(hits('DELETE FROM "payments";')).toBe(1);
    expect(hits('ALTER TABLE "users" ALTER COLUMN "email" SET DATA TYPE TEXT;')).toBe(1);
    expect(hits('ALTER TABLE "payments" ADD CONSTRAINT x FOREIGN KEY ("b") REFERENCES "bookings"("id") ON DELETE CASCADE;')).toBe(0);
    expect(hits('-- DROP TABLE "users"; is only a comment')).toBe(0);
  });
});

/** Table name -> column names, from CREATE TABLE / ADD COLUMN / DROP statements. */
function tablesFrom(sql: string): Map<string, Set<string>> {
  const tables = new Map<string, Set<string>>();
  const clean = stripComments(sql);
  for (const m of clean.matchAll(/CREATE TABLE\s+"(\w+)"\s*\(([\s\S]*?)\n\);/g)) {
    const cols = [...m[2].matchAll(/^\s*"(\w+)"\s/gm)].map((c) => c[1]);
    tables.set(m[1], new Set(cols));
  }
  for (const m of clean.matchAll(/ALTER TABLE\s+"(\w+)"([\s\S]*?);/g)) {
    const cols = tables.get(m[1]) ?? new Set<string>();
    for (const a of m[2].matchAll(/ADD COLUMN\s+"(\w+)"/g)) cols.add(a[1]);
    for (const d of m[2].matchAll(/DROP COLUMN\s+"(\w+)"/g)) cols.delete(d[1]);
    for (const r of m[2].matchAll(/RENAME COLUMN\s+"(\w+)"\s+TO\s+"(\w+)"/g)) {
      cols.delete(r[1]);
      cols.add(r[2]);
    }
    tables.set(m[1], cols);
  }
  for (const m of clean.matchAll(/DROP TABLE\s+(?:IF EXISTS\s+)?"(\w+)"/g)) tables.delete(m[1]);
  return tables;
}

describe('schema.prisma matches the migrations', () => {
  it('every table and column in schema.prisma is created by a migration (run `pnpm db:migrate:dev` if not)', () => {
    // Offline: Prisma prints the SQL for the whole schema; no database or shadow database needed.
    const schemaSql = execFileSync(
      join(ROOT, 'node_modules', '.bin', 'prisma'),
      ['migrate', 'diff', '--from-empty', '--to-schema', 'prisma/schema.prisma', '--script'],
      { cwd: ROOT, encoding: 'utf8', env: { ...process.env, DATABASE_URL: '', DATABASE_URL_UNPOOLED: '' } },
    );
    const fromMigrations = tablesFrom(migrations.map(sqlOf).join('\n'));
    const toObj = (t: Map<string, Set<string>>) =>
      Object.fromEntries([...t].map(([k, v]) => [k, [...v].sort()]).sort(([a], [b]) => String(a).localeCompare(String(b))));
    expect(toObj(fromMigrations)).toEqual(toObj(tablesFrom(schemaSql)));
  });
});
