/**
 * Checks and redaction for Postgres connection strings.
 * No 'server-only' import: the seed and smoke scripts run this under plain Node.
 */

const ALLOWED_PROTOCOLS = new Set(['postgres:', 'postgresql:']);
/** sslmode values that refuse to fall back to plain TCP. */
const SAFE_SSL_MODES = new Set(['require', 'verify-ca', 'verify-full']);
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export type DatabaseUrlInfo = { host: string; database: string; pooled: boolean };

/**
 * Throws if `url` is not a Postgres URL that can be used safely: it must have
 * credentials, and any non-local host must force TLS with sslmode=require or stricter.
 * Error messages never contain the URL itself.
 */
export function assertSafeDatabaseUrl(url: string | undefined, name = 'DATABASE_URL'): DatabaseUrlInfo {
  if (!url) throw new Error(`${name} is not set. Run \`neon env pull\` first.`);
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`${name} is not a valid URL.`);
  }
  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new Error(`${name} must start with postgres:// or postgresql://.`);
  }
  if (!parsed.username || !parsed.password) throw new Error(`${name} has no username or password.`);
  const database = parsed.pathname.replace(/^\//, '');
  if (!database) throw new Error(`${name} has no database name.`);
  const local = LOCAL_HOSTS.has(parsed.hostname);
  const sslmode = parsed.searchParams.get('sslmode');
  if (!local && !SAFE_SSL_MODES.has(sslmode ?? '')) {
    throw new Error(`${name} must use sslmode=require (or verify-ca / verify-full) for a remote host.`);
  }
  return { host: parsed.hostname, database, pooled: parsed.hostname.includes('-pooler') };
}

/** Replace the user:password part of any Postgres URL in `text`, e.g. before logging an error. */
export function redactDatabaseUrls(text: string): string {
  return text.replace(/(postgres(?:ql)?:\/\/)[^\s/@"'`]+@/gi, '$1<redacted>@');
}
