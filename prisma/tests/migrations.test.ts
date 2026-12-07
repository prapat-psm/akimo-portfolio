/**
 * Offline safety checks for prisma/migrations. Nothing here connects to a real database
 * (the drift check uses an in-memory PGlite).
 * `pnpm db:migrate` runs these first and refuses to touch the database if one fails.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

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

describe('schema.prisma matches the migrations', () => {
  // Prisma replays every migration into a throwaway in-memory Postgres (PGlite) and
  // compares the result with schema.prisma: tables, columns, types, indexes, enums, FKs.
  // Real database URLs are overridden, so this can never reach Neon.
  let db: PGlite;
  let server: PGLiteSocketServer;
  let shadowUrl: string;

  beforeAll(async () => {
    db = await PGlite.create();
    server = new PGLiteSocketServer({ db, port: 0, host: '127.0.0.1' });
    await server.start();
    shadowUrl = `postgresql://postgres@${server.getServerConn()}/postgres?sslmode=disable`;
  });

  afterAll(async () => {
    await server?.stop();
    await db?.close();
  });

  /**
   * Exit code 0 = no difference, 2 = the schema has changes with no migration.
   * Async on purpose: the PGlite server runs in this process and must keep answering.
   */
  async function diff(schemaPath: string) {
    const unused = 'postgresql://127.0.0.1:1/unused';
    const run = promisify(execFile);
    const r = await run(
      join(ROOT, 'node_modules', '.bin', 'prisma'),
      ['migrate', 'diff', '--from-migrations', 'prisma/migrations', '--to-schema', schemaPath, '--exit-code'],
      { cwd: ROOT, encoding: 'utf8', env: { ...process.env, SHADOW_DATABASE_URL: shadowUrl, DATABASE_URL: unused, DATABASE_URL_UNPOOLED: unused } },
    ).then(
      (ok) => ({ code: 0, out: ok.stdout }),
      (e: { code: number; stdout: string; stderr: string }) => ({ code: e.code, out: `${e.stdout}${e.stderr}` }),
    );
    return r;
  }

  it('has a migration for every change in schema.prisma (run `pnpm db:migrate:dev` if not)', async () => {
    const { code, out } = await diff('prisma/schema.prisma');
    expect(code, out).toBe(0);
  }, 60_000);

  it('detects a schema change that has no migration', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'drift-'));
    const schema = join(tmp, 'schema.prisma');
    writeFileSync(schema, readFileSync(join(ROOT, 'prisma', 'schema.prisma'), 'utf8').replace(/(\n\s*brief\s+String)/, '$1\n  driftCheck String?'));
    try {
      expect((await diff(schema)).code).toBe(2);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  }, 60_000);
});
