import { describe, expect, it } from 'vitest';
import { CONTENT_KEYS, contentDefaults, contentSchemas, parseContent } from './schemas';

describe('content schemas', () => {
  it.each(CONTENT_KEYS)('defaults for %s pass their own schema', (key) => {
    expect(contentSchemas[key].safeParse(contentDefaults[key]).success).toBe(true);
  });

  it('falls back to defaults for a missing or broken row', () => {
    expect(parseContent('home', undefined)).toEqual(contentDefaults.home);
    expect(parseContent('home', { title: '' })).toEqual(contentDefaults.home);
  });

  it('only allows https links (no javascript: or http:)', () => {
    const link = { id: 'x', label: 'X', handle: '@x', primary: false };
    const ok = (href: string | null) => contentSchemas.links.safeParse({ items: [{ ...link, href }] }).success;
    expect(ok('https://x.com/a')).toBe(true);
    expect(ok(null)).toBe(true);
    expect(ok('javascript:alert(1)')).toBe(false);
    expect(ok('http://x.com')).toBe(false);
  });

  it('rejects two primary links and min days > max days', () => {
    const l = { label: 'L', handle: 'h', href: null, primary: true };
    expect(contentSchemas.links.safeParse({ items: [{ id: 'a', ...l }, { id: 'b', ...l }] }).success).toBe(false);
    expect(contentSchemas.commission.safeParse({ ...contentDefaults.commission, deliveryDaysMin: 40 }).success).toBe(false);
  });
});
