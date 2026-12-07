import { describe, expect, it } from 'vitest';
import { allowAll, memoryRateLimiter } from './rate-limit';

describe('memoryRateLimiter', () => {
  it('allows `limit` hits per window, then blocks until the window passes', async () => {
    let now = 0;
    const rl = memoryRateLimiter(2, 60_000, () => now);
    expect((await rl.limit({ key: 'a' })).success).toBe(true);
    expect((await rl.limit({ key: 'a' })).success).toBe(true);
    expect((await rl.limit({ key: 'a' })).success).toBe(false);
    expect((await rl.limit({ key: 'b' })).success).toBe(true); // keys are separate
    now = 60_000;
    expect((await rl.limit({ key: 'a' })).success).toBe(true);
  });
});

describe('allowAll', () => {
  it('blocks when any key is over the limit and skips empty keys', async () => {
    const rl = memoryRateLimiter(1, 60_000, () => 0);
    expect(await allowAll(rl, ['user:1', null, 'ip:1'])).toBe(true);
    expect(await allowAll(rl, ['user:2', 'ip:1'])).toBe(false); // same IP, new account
  });
});
