import 'server-only';
import { createNeonAuth } from '@neon/auth/next/server';
import { requireEnv } from './env';

type NeonAuth = ReturnType<typeof createNeonAuth>;
let instance: NeonAuth | undefined;

/** Neon Auth (managed Better Auth). Created lazily so `next build` works without env vars. */
export function getAuth(): NeonAuth {
  instance ??= createNeonAuth({
    baseUrl: requireEnv('NEON_AUTH_BASE_URL'),
    cookies: { secret: requireEnv('NEON_AUTH_COOKIE_SECRET') },
  });
  return instance;
}
