import { describe, expect, it } from 'vitest';
import { assertSafeDatabaseUrl, redactDatabaseUrls } from './db-url';

const NEON = 'postgresql://app_user:s3cret-pass@ep-example-123.us-east-2.aws.neon.tech/neondb?sslmode=require';
const NEON_POOLED = NEON.replace('ep-example-123', 'ep-example-123-pooler');

describe('assertSafeDatabaseUrl', () => {
  it('accepts a Neon URL with sslmode=require and reports host, database and pooling', () => {
    expect(assertSafeDatabaseUrl(NEON)).toEqual({
      host: 'ep-example-123.us-east-2.aws.neon.tech',
      database: 'neondb',
      pooled: false,
    });
    expect(assertSafeDatabaseUrl(NEON_POOLED).pooled).toBe(true);
  });

  it('accepts a local database without TLS', () => {
    expect(assertSafeDatabaseUrl('postgres://u:p@localhost:5432/dev').host).toBe('localhost');
  });

  it.each([
    ['missing', undefined, /is not set/],
    ['empty', '', /is not set/],
    ['not a URL', 'neondb', /not a valid URL/],
    ['wrong protocol', 'mysql://u:p@host/db?sslmode=require', /postgres:\/\//],
    ['no password', 'postgresql://u@host.neon.tech/db?sslmode=require', /username or password/],
    ['no database', 'postgresql://u:p@host.neon.tech/?sslmode=require', /database name/],
    ['no sslmode on a remote host', 'postgresql://u:p@host.neon.tech/db', /sslmode=require/],
    ['sslmode=prefer can fall back to plain TCP', 'postgresql://u:p@host.neon.tech/db?sslmode=prefer', /sslmode/],
    ['sslmode=disable', 'postgresql://u:p@host.neon.tech/db?sslmode=disable', /sslmode/],
  ])('rejects a URL with %s', (_label, url, message) => {
    expect(() => assertSafeDatabaseUrl(url)).toThrow(message);
  });

  it('never puts the URL or password in the error message', () => {
    const bad = 'postgresql://u:hunter2@host.neon.tech/db?sslmode=disable';
    expect(() => assertSafeDatabaseUrl(bad, 'DATABASE_URL_UNPOOLED')).toThrow(/^DATABASE_URL_UNPOOLED /);
    try {
      assertSafeDatabaseUrl(bad);
    } catch (e) {
      expect((e as Error).message).not.toContain('hunter2');
      expect((e as Error).message).not.toContain('host.neon.tech');
    }
  });
});

describe('redactDatabaseUrls', () => {
  it('hides credentials but keeps the host for debugging', () => {
    const out = redactDatabaseUrls(`connect failed: ${NEON} (retrying)`);
    expect(out).not.toContain('s3cret-pass');
    expect(out).not.toContain('app_user');
    expect(out).toContain('postgresql://<redacted>@ep-example-123.us-east-2.aws.neon.tech/neondb');
  });

  it('handles several URLs, postgres:// and quoted values', () => {
    const out = redactDatabaseUrls(`a="postgres://x:y@h1/d" b='postgresql://p:q@h2/d'`);
    expect(out).toBe(`a="postgres://<redacted>@h1/d" b='postgresql://<redacted>@h2/d'`);
  });

  it('leaves text without credentials alone', () => {
    expect(redactDatabaseUrls('no url here, postgres://host/db')).toBe('no url here, postgres://host/db');
  });
});
