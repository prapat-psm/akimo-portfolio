import { execFile } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const run = promisify(execFile);
let db: PGlite;
let server: PGLiteSocketServer;
let shadowUrl: string;

beforeAll(async () => {
  // In-memory Postgres (WASM). Prisma replays the migrations into it as a shadow DB.
  db = await PGlite.create();
  server = new PGLiteSocketServer({ db, port: 0, host: '127.0.0.1' });
  await server.start();
  shadowUrl = `postgresql://postgres:postgres@${server.getServerConn()}/postgres?sslmode=disable`;
});

afterAll(async () => {
  await server?.stop();
  await db?.close();
});

/** Exit code 0 = migrations match the schema, 2 = they differ. */
async function diff(schemaPath: string) {
  const env = {
    ...process.env,
    SHADOW_DATABASE_URL: shadowUrl,
    // Never let a real database URL from .env.local reach this command.
    DATABASE_URL: 'postgresql://unused:unused@127.0.0.1:1/unused',
    DATABASE_URL_UNPOOLED: 'postgresql://unused:unused@127.0.0.1:1/unused',
  };
  const args = ['prisma', 'migrate', 'diff', '--from-migrations', 'prisma/migrations', '--to-schema', schemaPath, '--exit-code'];
  try {
    const { stdout } = await run('pnpm', ['exec', ...args], { env });
    return { code: 0, out: stdout };
  } catch (e) {
    const err = e as { code: number; stdout: string; stderr: string };
    return { code: err.code, out: err.stdout + err.stderr };
  }
}

describe('schema vs migrations', () => {
  it('schema.prisma has a migration for every change', async () => {
    const { code, out } = await diff('prisma/schema.prisma');
    expect(code, `Schema and migrations differ. Run \`pnpm db:migrate:dev --name <change>\`.\n${out}`).toBe(0);
  });

  it('detects a schema change with no migration', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'drift-'));
    const schema = join(tmp, 'schema.prisma');
    copyFileSync('prisma/schema.prisma', schema);
    const src = readFileSync(schema, 'utf8').replace('brief          String', 'brief          String\n  driftCheck     String?');
    writeFileSync(schema, src);
    try {
      expect((await diff(schema)).code).toBe(2);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});
