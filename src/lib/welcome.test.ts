import { describe, expect, it } from 'vitest';
import { oauthCallbackPath, withWelcome } from './welcome';

describe('withWelcome', () => {
  it('adds the flag to a plain path', () => {
    expect(withWelcome('/account')).toBe('/account?welcome=1');
  });
  it('keeps existing params', () => {
    expect(withWelcome('/account?booked=3')).toBe('/account?booked=3&welcome=1');
  });
});

describe('oauthCallbackPath', () => {
  it('encodes next', () => {
    expect(oauthCallbackPath('/commission/book?x=1')).toBe('/auth/callback?next=%2Fcommission%2Fbook%3Fx%3D1');
  });
});
