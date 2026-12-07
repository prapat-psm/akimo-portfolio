import { describe, expect, it } from 'vitest';
import { migrationUrl } from './db-url';

const direct = 'postgresql://u:p@ep-cool-1.ap-southeast-1.aws.neon.tech/neondb?sslmode=require';
const pooled = 'postgresql://u:p@ep-cool-1-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require';

describe('migrationUrl', () => {
  it('prefers the direct URL', () => {
    expect(migrationUrl({ DATABASE_URL: pooled, DATABASE_URL_UNPOOLED: direct })).toBe(direct);
  });
  it('accepts DATABASE_URL when it is already direct (local Postgres)', () => {
    expect(migrationUrl({ DATABASE_URL: direct })).toBe(direct);
  });
  it('refuses a pooled URL', () => {
    expect(() => migrationUrl({ DATABASE_URL: pooled })).toThrow(/direct URL/);
  });
  it('refuses missing, invalid and non-postgres URLs', () => {
    expect(() => migrationUrl({})).toThrow(/not set/);
    expect(() => migrationUrl({ DATABASE_URL: 'not a url' })).toThrow(/valid/);
    expect(() => migrationUrl({ DATABASE_URL: 'mysql://u:p@h/db' })).toThrow(/postgres/);
  });
  it('never puts the URL (password) in the error', () => {
    expect(() => migrationUrl({ DATABASE_URL: pooled })).toThrow(expect.not.objectContaining({ message: expect.stringContaining('u:p@') }));
  });
});
