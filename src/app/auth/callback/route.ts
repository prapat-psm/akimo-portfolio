import { NextResponse, type NextRequest } from 'next/server';
import { safeNext } from '@/lib/safe-next';
import { withWelcome } from '@/lib/welcome';
import { getAuth } from '@/server/auth';

/**
 * Google (or any OAuth provider) → Neon Auth → here, as
 * `/auth/callback?next=/account&neon_auth_session_verifier=…`.
 *
 * The verifier is a one-time ticket. Neon's middleware swaps it (plus the
 * session_challenge cookie set when the user clicked the button) for our session
 * cookie. Neon expects that to run in proxy.ts, but we have no proxy.ts
 * (OpenNext on Workers), so this route runs the same middleware for just this URL.
 *
 * On success the middleware answers with a redirect that carries Set-Cookie;
 * we keep the cookies and send the user on to `next` with the welcome toast.
 */
export async function GET(request: NextRequest) {
  const next = safeNext(request.nextUrl.searchParams.get('next'));
  const result = await getAuth().middleware({ loginUrl: '/login' })(request);

  const cookies = result.headers.getSetCookie();
  const exchanged = result.status >= 300 && result.status < 400 && cookies.length > 0;

  const target = exchanged
    ? withWelcome(next)
    : `/login?next=${encodeURIComponent(next)}&error=oauth`;
  const response = NextResponse.redirect(new URL(target, request.url));
  for (const cookie of cookies) response.headers.append('Set-Cookie', cookie);
  return response;
}
