import { describe, expect, it } from 'vitest';
import { safeNext } from './safe-next';

describe('safeNext (open redirect guard)', () => {
  it.each(['/account', '/commission/book', '/admin?tab=1'])('keeps same-site path %s', (p) => {
    expect(safeNext(p)).toBe(p);
  });

  it.each([null, undefined, '', 'https://evil.com', '//evil.com', '/\\evil.com', 'javascript:alert(1)'])(
    'falls back for %s',
    (p) => {
      expect(safeNext(p)).toBe('/account');
    },
  );
});
