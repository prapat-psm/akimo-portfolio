import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearMemo, memo } from './memo';

beforeEach(() => clearMemo());

describe('memo', () => {
  it('loads once within the TTL', async () => {
    const load = vi.fn().mockResolvedValue('a');
    expect(await memo('k', 1000, load, 0)).toBe('a');
    expect(await memo('k', 1000, load, 999)).toBe('a');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('reloads after the TTL', async () => {
    const load = vi.fn().mockResolvedValueOnce('old').mockResolvedValueOnce('new');
    await memo('k', 1000, load, 0);
    expect(await memo('k', 1000, load, 1000)).toBe('new');
  });

  it('serves later callers from the stored value', async () => {
    const load = vi.fn().mockResolvedValue('a');
    await memo('k', 1000, load, 0);
    await Promise.all([memo('k', 1000, load, 1), memo('k', 1000, load, 2)]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('does not cache failures', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('db down')).mockResolvedValueOnce('ok');
    await expect(memo('k', 1000, load, 0)).rejects.toThrow('db down');
    expect(await memo('k', 1000, load, 1)).toBe('ok');
  });

  it('clearMemo forces a reload', async () => {
    const load = vi.fn().mockResolvedValueOnce('old').mockResolvedValueOnce('new');
    await memo('k', 1000, load, 0);
    clearMemo();
    expect(await memo('k', 1000, load, 1)).toBe('new');
  });
});
