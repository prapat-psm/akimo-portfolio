import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';
import { migrationUrl } from './src/server/db-url';

// `neon deploy` / `neon env pull` write to .env.local (or .env).
config({ path: ['.env.local', '.env'], quiet: true });

// `prisma generate` needs no database, so only validate when a URL exists.
const hasUrl = Boolean(process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL);

export default defineConfig({
  schema: 'prisma/schema.prisma',
  // Safety tests run first; the seed only starts if they pass.
  migrations: { path: 'prisma/migrations', seed: 'vitest run --project db-safety && tsx prisma/seed.ts' },
  datasource: {
    url: hasUrl ? migrationUrl(process.env) : '',
    // Only set by the drift test (a throwaway in-memory PGlite), never a real DB.
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
