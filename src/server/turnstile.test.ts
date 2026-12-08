import { describe, expect, it, vi } from 'vitest';
import { verifyTurnstile } from './turnstile';

const reply = (json: unknown) => vi.fn(async () => new Response(JSON.stringify(json)));

describe('verifyTurnstile', () => {
  it('rejects a missing token without calling Cloudflare', async () => {
    const fetch = reply({ success: true });
    expect(await verifyTurnstile(null, { secret: 's', fetch })).toEqual({ ok: false, reason: 'missing-token' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('sends secret, token and ip as a form post', async () => {
    const fetch = reply({ success: true, action: 'booking' });
    expect(await verifyTurnstile('tok', { secret: 's', ip: '1.2.3.4', expectedAction: 'booking', fetch })).toEqual({ ok: true });
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    const body = init.body as URLSearchParams;
    expect(body.get('secret')).toBe('s');
    expect(body.get('response')).toBe('tok');
    expect(body.get('remoteip')).toBe('1.2.3.4');
  });

  it('fails when Cloudflare says no, or the action differs', async () => {
    expect(await verifyTurnstile('t', { secret: 's', fetch: reply({ success: false, 'error-codes': ['timeout-or-duplicate'] }) })).toEqual({
      ok: false,
      reason: 'timeout-or-duplicate',
    });
    expect(
      await verifyTurnstile('t', { secret: 's', expectedAction: 'booking', fetch: reply({ success: true, action: 'login' }) }),
    ).toEqual({ ok: false, reason: 'wrong-action' });
  });

  it('fails closed when Cloudflare cannot be reached', async () => {
    const fetch = vi.fn(async () => {
      throw new Error('network');
    });
    expect(await verifyTurnstile('t', { secret: 's', fetch })).toEqual({ ok: false, reason: 'verify-unreachable' });
  });
});
