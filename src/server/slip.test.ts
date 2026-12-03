import { describe, expect, it } from 'vitest';
import { SLIP_MAX_BYTES, checkSlip, slipKey } from './slip';

describe('checkSlip', () => {
  it('accepts a normal image', () => {
    expect(checkSlip({ type: 'image/png', size: 1000 })).toEqual({ ok: true, ext: 'png' });
  });
  it('rejects other types, empty and too large files', () => {
    expect(checkSlip({ type: 'application/pdf', size: 1000 }).ok).toBe(false);
    expect(checkSlip({ type: 'image/png', size: 0 }).ok).toBe(false);
    expect(checkSlip({ type: 'image/png', size: SLIP_MAX_BYTES + 1 }).ok).toBe(false);
  });
});

describe('slipKey', () => {
  it('builds a per-booking key', () => {
    expect(slipKey('ckabc123', 'DEPOSIT', 'jpg', 'u1')).toBe('slips/ckabc123/deposit-u1.jpg');
  });
  it('blocks path tricks in the booking id', () => {
    expect(() => slipKey('../x', 'FINAL', 'jpg')).toThrow();
  });
});
