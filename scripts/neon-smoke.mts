/**
 * End-to-end check of the Neon services from your machine:
 *   pnpm neon:smoke
 * Needs the env vars from `neon deploy` / `neon env pull` in .env.local.
 */
import { neonConfig } from '@neondatabase/serverless';
import { PrismaNeon } from '@prisma/adapter-neon';
import { config } from 'dotenv';
import { Files } from 'files-sdk';
import { neon } from 'files-sdk/neon';
import ws from 'ws';
import { PrismaClient } from '../src/generated/prisma-node/client';
import { assertSafeDatabaseUrl, redactDatabaseUrls } from '../src/server/db-url';

config({ path: ['.env.local', '.env'], quiet: true });
neonConfig.webSocketConstructor = ws;

async function postgres() {
  assertSafeDatabaseUrl(process.env.DATABASE_URL, 'DATABASE_URL');
  const db = new PrismaClient({ adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL! }) });
  try {
    const types = await db.commissionType.count();
    const setting = await db.setting.findUnique({ where: { id: 1 } });
    return `commission_types=${types}, commissionsOpen=${setting?.commissionsOpen}`;
  } finally {
    await db.$disconnect();
  }
}

async function storage() {
  const files = new Files({ adapter: neon({ bucket: 'uploads' }) });
  const key = `smoke/${crypto.randomUUID()}.txt`;
  await files.upload(key, 'hello akimo', { contentType: 'text/plain' });
  const text = await (await files.download(key)).text();
  const url = await files.url(key, { expiresIn: 60 });
  const viaUrl = await (await fetch(url)).text();
  await files.delete(key);
  if (text !== 'hello akimo' || viaUrl !== 'hello akimo') throw new Error('content mismatch');
  return `upload/download/presigned/delete ok (${key})`;
}

async function auth() {
  const res = await fetch(`${process.env.NEON_AUTH_BASE_URL}/ok`);
  return `GET /ok -> ${res.status}`;
}

for (const [name, fn] of Object.entries({ postgres, storage, auth })) {
  try {
    console.log(`PASS ${name}: ${await fn()}`);
  } catch (e) {
    console.log(`FAIL ${name}: ${redactDatabaseUrls((e as Error).message)}`);
    process.exitCode = 1;
  }
}
