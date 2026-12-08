/** Query flag that tells the next page to show the welcome toast once. */
export const WELCOME_PARAM = 'welcome';

/** "/account" → "/account?welcome=1" (keeps existing params and hash). */
export function withWelcome(path: string): string {
  const url = new URL(path, 'http://x');
  url.searchParams.set(WELCOME_PARAM, '1');
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Where Google sends people back to: our callback, which then goes on to `next`. */
export function oauthCallbackPath(next: string): string {
  return `/auth/callback?next=${encodeURIComponent(next)}`;
}
