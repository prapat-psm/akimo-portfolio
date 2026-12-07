/**
 * Picks the connection string for migrations and the seed.
 * Migrations must use Neon's direct URL: the pooled one (host has "-pooler")
 * goes through PgBouncer and breaks Prisma Migrate in confusing ways.
 */
export function migrationUrl(env: Record<string, string | undefined>): string {
  const url = env.DATABASE_URL_UNPOOLED || env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL_UNPOOLED is not set. Run `pnpm dlx neon@latest env pull`.');

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('Database URL is not a valid URL.');
  }
  if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') {
    throw new Error(`Database URL must be postgres, got ${parsed.protocol}`);
  }
  if (parsed.hostname.includes('-pooler')) {
    throw new Error('Migrations need the direct URL. Set DATABASE_URL_UNPOOLED (host without "-pooler").');
  }
  return url;
}
