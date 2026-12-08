import { describe, expect, it } from 'vitest';
import { displayName } from './display-name';

describe('displayName', () => {
  it('uses the first name', () => expect(displayName({ name: ' Somchai  Jaidee ' })).toBe('Somchai'));
  it('falls back to the email', () => expect(displayName({ name: '', email: 'akimo@example.com' })).toBe('akimo'));
  it('handles no user', () => expect(displayName(null)).toBe(''));
});
