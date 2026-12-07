import { PrismaNeon } from '@prisma/adapter-neon';
import { neonConfig } from '@neondatabase/serverless';
import { config } from 'dotenv';
import ws from 'ws';
import { commissionTypes } from '../src/content/commissions';
import { PrismaClient } from '../src/generated/prisma-node/client';
import { assertSafeDatabaseUrl, redactDatabaseUrls } from '../src/server/db-url';

config({ path: ['.env.local', '.env'], quiet: true });
neonConfig.webSocketConstructor = ws; // Node has no global WebSocket client here

const urlName = process.env.DATABASE_URL_UNPOOLED ? 'DATABASE_URL_UNPOOLED' : 'DATABASE_URL';
const url = process.env[urlName];
const target = assertSafeDatabaseUrl(url, urlName); // throws before connecting; never prints the URL
console.log(`Seeding ${target.database} on ${target.host}`);
const db = new PrismaClient({ adapter: new PrismaNeon({ connectionString: url! }) });

async function main() {
  for (const [i, c] of commissionTypes.entries()) {
    const data = {
      name: c.name,
      detail: c.detail,
      priceThbMinor: c.thb.amountMinor,
      priceUsdMinor: c.usd?.amountMinor ?? null,
      startingAt: c.startingAt ?? false,
      sortOrder: i,
    };
    await db.commissionType.upsert({ where: { id: c.id }, create: { id: c.id, ...data }, update: data });
  }
  // Closed by default: Akimo opens it from the admin page later.
  await db.setting.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
  console.log(`Seeded ${commissionTypes.length} commission types and settings.`);
}

main()
  .catch((e: unknown) => {
    // Prisma errors can echo the connection string; never print credentials.
    console.error(redactDatabaseUrls(e instanceof Error ? (e.stack ?? e.message) : String(e)));
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
