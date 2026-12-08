/**
 * Rate limiting for form submits.
 * Production: the Cloudflare Workers rate limit binding BOOKING_LIMITER (wrangler.jsonc),
 * free on every plan, counted per Cloudflare location.
 * Local dev / tests: a small in-memory window with the same shape.
 */
export type RateLimiter = { limit(opts: { key: string }): Promise<{ success: boolean }> };

export function memoryRateLimiter(limit: number, periodMs: number, now: () => number = Date.now): RateLimiter {
  const hits = new Map<string, number[]>();
  return {
    async limit({ key }) {
      const t = now();
      const recent = (hits.get(key) ?? []).filter((at) => t - at < periodMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return { success: false };
      }
      recent.push(t);
      hits.set(key, recent);
      return { success: true };
    },
  };
}

/** Check every key (e.g. user id AND ip); any one over the limit blocks. */
export async function allowAll(limiter: RateLimiter, keys: (string | null | undefined)[]): Promise<boolean> {
  for (const key of keys) {
    if (!key) continue;
    const { success } = await limiter.limit({ key });
    if (!success) return false;
  }
  return true;
}
