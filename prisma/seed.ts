import { PrismaNeon } from '@prisma/adapter-neon';
import { neonConfig } from '@neondatabase/serverless';
import { config } from 'dotenv';
import ws from 'ws';
import { commissionTypes } from '../src/content/commissions';
import { PrismaClient } from '../src/generated/prisma-node/client';

config({ path: ['.env.local', '.env'], quiet: true });
neonConfig.webSocketConstructor = ws; // Node has no global WebSocket client here

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set. Run `neon env pull` first.');
const db = new PrismaClient({ adapter: new PrismaNeon({ connectionString: url }) });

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

main().finally(() => db.$disconnect());
