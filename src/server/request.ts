import 'server-only';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { headers } from 'next/headers';
import { memoryRateLimiter, type RateLimiter } from './rate-limit';
import { TEST_KEYS } from './turnstile';

/** Client IP as Cloudflare saw it (null in local dev). */
export async function clientIp(): Promise<string | null> {
  const h = await headers();
  return h.get('cf-connecting-ip') ?? h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null;
}

const devLimiter = memoryRateLimiter(3, 60_000);

/** BOOKING_LIMITER binding on Workers; in-memory fallback for `next dev` and tests. */
export function bookingLimiter(): RateLimiter {
  try {
    const env = getCloudflareContext().env as unknown as { BOOKING_LIMITER?: RateLimiter };
    if (env.BOOKING_LIMITER) return env.BOOKING_LIMITER;
  } catch {
    // not running on Workers
  }
  return devLimiter;
}

/**
 * Turnstile keys. Production MUST set both; the always-pass test keys are only used
 * outside production so `next dev` works without a Cloudflare account.
 */
export function turnstileKeys(): { site: string; secret: string } {
  const site = process.env.TURNSTILE_SITE_KEY;
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (site && secret) return { site, secret };
  if (process.env.NODE_ENV === 'production') throw new Error('Missing TURNSTILE_SITE_KEY / TURNSTILE_SECRET_KEY');
  return TEST_KEYS;
}
