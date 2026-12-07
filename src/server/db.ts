import 'server-only';
import { PrismaNeon } from '@prisma/adapter-neon';
import { cache } from 'react';
import { PrismaClient } from '@/generated/prisma/client';
import { requireEnv } from './env';

export type Db = PrismaClient;

/**
 * One Prisma client per request.
 * Workers cannot reuse a WebSocket opened by another request, so we never keep a
 * global client. React `cache` dedupes calls within one server render.
 * DATABASE_URL is the pooled (-pooler) Neon URL.
 */
export const getDb = cache((): Db => {
  const adapter = new PrismaNeon({ connectionString: requireEnv('DATABASE_URL') });
  return new PrismaClient({ adapter });
});
