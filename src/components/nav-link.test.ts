import { describe, expect, it } from 'vitest';
import { isActivePath } from './nav-link';

describe('isActivePath', () => {
  it('matches the same path', () => expect(isActivePath('/gallery', '/gallery')).toBe(true));
  it('matches sub-pages', () => expect(isActivePath('/admin/home', '/admin')).toBe(true));
  it('exact ignores sub-pages', () => expect(isActivePath('/admin/home', '/admin', true)).toBe(false));
  it('does not match a shared prefix', () => expect(isActivePath('/commission-x', '/commission')).toBe(false));
  it('home only matches itself', () => expect(isActivePath('/gallery', '/')).toBe(false));
});
