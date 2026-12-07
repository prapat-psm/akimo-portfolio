/** Secrets and SQL-injection guards for everything that talks to the database. */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'dotenv';
import { describe, expect, it } from 'vitest';
import { assertSafeDatabaseUrl } from '@/server/db-url';

const ROOT = join(__dirname, '..', '..');
const git = (...args: string[]) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' });
const tracked = git('ls-files').split('\n').filter(Boolean);

const SECRET_FILES = ['.env', '.env.local', '.env.production', '.dev.vars'];

describe('secrets stay out of git', () => {
  it('no .env or .dev.vars file is tracked (only *.example)', () => {
    const leaked = tracked.filter((f) => /(^|\/)(\.env|\.dev\.vars)(\.|$)/.test(f) && !f.endsWith('.example'));
    expect(leaked).toEqual([]);
  });

  it.each(SECRET_FILES)('%s is ignored by .gitignore', (file) => {
    // check-ignore exits non-zero (and execFileSync throws) when the file would NOT be ignored.
    expect(() => git('check-ignore', '--no-index', '-q', file)).not.toThrow();
  });

  it('no tracked file contains a Postgres URL with a password', () => {
    const sourceFiles = tracked.filter((f) => /\.(m?[jt]sx?|json|ya?ml|toml|sql|md|prisma)$/.test(f) && !f.includes('db-url.test'));
    // Placeholder hosts are allowed: localhost, a bare "host", or any host containing "example".
    const withCreds = /postgres(ql)?:\/\/[^\s:/@"'`]+:[^\s@"'`]+@(?!(localhost|127\.0\.0\.1|host)\b)(?![^\s/"'`]*example)/;
    const hits = sourceFiles.filter((f) => existsSync(join(ROOT, f)) && withCreds.test(readFileSync(join(ROOT, f), 'utf8')));
    expect(hits).toEqual([]);
  });
});

describe('no SQL injection through raw queries', () => {
  it('no code calls $queryRawUnsafe / $executeRawUnsafe (use the tagged $queryRaw`...` form)', () => {
    const code = tracked.filter(
      (f) => /\.(m?[jt]sx?)$/.test(f) && !f.startsWith('src/generated/') && !f.startsWith('prisma/tests/'),
    );
    const hits = code.filter((f) => /\$(queryRawUnsafe|executeRawUnsafe)\b/.test(readFileSync(join(ROOT, f), 'utf8')));
    expect(hits).toEqual([]);
  });

  it('no code builds a $queryRaw / $executeRaw call with a string instead of a template', () => {
    const code = tracked.filter((f) => /\.(m?[jt]sx?)$/.test(f) && !f.startsWith('src/generated/'));
    const hits = code.filter((f) => /\$(queryRaw|executeRaw)\s*\(/.test(readFileSync(join(ROOT, f), 'utf8')));
    expect(hits).toEqual([]);
  });
});

// Only on a machine that has pulled the Neon env. Values are never printed: the
// assertion errors name the variable, not its value.
const localEnvFile = ['.env.local', '.env'].map((f) => join(ROOT, f)).find(existsSync);
const localEnv = localEnvFile ? parse(readFileSync(localEnvFile)) : {};

describe.skipIf(!localEnv.DATABASE_URL)('local database env (.env.local)', () => {
  it('DATABASE_URL is a safe, pooled connection (used by the app)', () => {
    const info = assertSafeDatabaseUrl(localEnv.DATABASE_URL, 'DATABASE_URL');
    expect(info.pooled, 'DATABASE_URL should be the -pooler host').toBe(true);
  });

  it.skipIf(!localEnv.DATABASE_URL_UNPOOLED)('DATABASE_URL_UNPOOLED is a safe, direct connection (used by migrate)', () => {
    const info = assertSafeDatabaseUrl(localEnv.DATABASE_URL_UNPOOLED, 'DATABASE_URL_UNPOOLED');
    expect(info.pooled, 'DATABASE_URL_UNPOOLED must not be the -pooler host').toBe(false);
  });
});
