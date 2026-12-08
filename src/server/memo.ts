/**
 * Tiny in-memory cache that lives as long as the Worker isolate (usually minutes,
 * shared by the requests that isolate serves). Free and needs no KV, but each
 * isolate has its own copy: after an admin edit, other isolates may serve the old
 * value until `ttlMs` runs out. Only use it for public, non-personal data.
 *
 * Only RESOLVED values are stored. Workers do not let one request wait on I/O that
 * another request started, so an in-flight load is never shared: on a miss each
 * request loads for itself, and the first to finish fills the cache.
 */
type Entry = { expires: number; value: unknown };

const store = new Map<string, Entry>();

export async function memo<T>(key: string, ttlMs: number, load: () => Promise<T>, now = Date.now()): Promise<T> {
  const hit = store.get(key);
  if (hit && hit.expires > now) return hit.value as T;
  const value = await load(); // a failed load throws and is not cached
  store.set(key, { expires: now + ttlMs, value });
  return value;
}

/** Drop everything (called after an admin save, so that isolate shows the edit at once). */
export function clearMemo(): void {
  store.clear();
}
