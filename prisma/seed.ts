import { PrismaNeon } from '@prisma/adapter-neon';
import { neonConfig } from '@neondatabase/serverless';
import { config } from 'dotenv';
import ws from 'ws';
import { commissionTypes } from '../src/content/commissions';
import { PrismaClient } from '../src/generated/prisma-node/client';
import { migrationUrl } from '../src/server/db-url';
import { seed } from './seed-data';

config({ path: ['.env.local', '.env'], quiet: true });
neonConfig.webSocketConstructor = ws; // Node has no global WebSocket client here

const db = new PrismaClient({ adapter: new PrismaNeon({ connectionString: migrationUrl(process.env) }) });

seed(db, commissionTypes)
  .then((n) => console.log(`Seeded ${n} commission types and settings.`))
  .finally(() => db.$disconnect());
