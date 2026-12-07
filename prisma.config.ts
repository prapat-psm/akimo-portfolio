import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

// `neon deploy` / `neon env pull` write to .env.local (or .env).
config({ path: ['.env.local', '.env'], quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'tsx prisma/seed.ts' },
  // Migrations need the direct (non-pooled) connection.
  datasource: {
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? '',
    // Only set by the drift test (a throwaway in-memory PGlite), never a real database.
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
