import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          environment: 'node',
          include: ['src/**/*.test.ts'],
          exclude: ['src/server/db-url.test.ts'], // runs in "db"
        },
      },
      {
        // Database safety checks. Offline only: no test here may connect to a real database
        // (the drift check replays migrations into an in-memory PGlite).
        // `pnpm db:migrate` and `pnpm db:seed` run this project first (`pnpm db:check`).
        extends: true,
        test: { name: 'db', environment: 'node', include: ['prisma/tests/**/*.test.ts', 'src/server/db-url.test.ts'] },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: ['src/**/*.test.tsx'],
          setupFiles: ['./vitest.setup.ts'],
        },
      },
    ],
  },
});
