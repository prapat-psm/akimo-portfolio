/**
 * Cloudflare Turnstile server check. The widget puts a one-time token in the form
 * (`cf-turnstile-response`); only this call proves a human solved it.
 * https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
 */
export const TURNSTILE_FIELD = 'cf-turnstile-response';
const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/** Cloudflare's always-pass test keys, used when no real keys are set (local dev only). */
export const TEST_KEYS = { site: '1x00000000000000000000AA', secret: '1x0000000000000000000000000000000AA' };

export type TurnstileResult = { ok: true } | { ok: false; reason: string };

export async function verifyTurnstile(
  token: unknown,
  opts: { secret: string; ip?: string | null; expectedAction?: string; fetch?: typeof fetch },
): Promise<TurnstileResult> {
  if (typeof token !== 'string' || token.length === 0) return { ok: false, reason: 'missing-token' };
  if (token.length > 2048) return { ok: false, reason: 'token-too-long' };

  const body = new URLSearchParams({ secret: opts.secret, response: token });
  if (opts.ip) body.set('remoteip', opts.ip);

  let json: { success?: boolean; action?: string; 'error-codes'?: string[] };
  try {
    const res = await (opts.fetch ?? fetch)(VERIFY_URL, { method: 'POST', body });
    json = await res.json();
  } catch {
    return { ok: false, reason: 'verify-unreachable' }; // fail closed
  }
  if (!json.success) return { ok: false, reason: json['error-codes']?.join(',') || 'failed' };
  if (opts.expectedAction && json.action && json.action !== opts.expectedAction) {
    return { ok: false, reason: 'wrong-action' };
  }
  return { ok: true };
}
