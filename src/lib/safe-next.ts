/**
 * Only same-site paths are allowed as a post-login redirect: "/account" is fine,
 * "https://evil.com", "//evil.com" and "/\evil.com" are not (open redirect).
 */
export function safeNext(next: string | null | undefined, fallback = '/account'): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return fallback;
  return next;
}
