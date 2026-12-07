import { describe, expect, it, vi } from 'vitest';
import { contentDefaults } from '@/content/schemas';
import { getContent, getVisibleLinks, saveContent } from './content';

const fakeDb = (row: unknown = null) =>
  ({
    pageContent: { findUnique: vi.fn().mockResolvedValue(row), upsert: vi.fn().mockResolvedValue({}) },
  }) as unknown as Parameters<typeof getContent>[0] & { pageContent: Record<string, ReturnType<typeof vi.fn>> };

describe('content service', () => {
  it('uses defaults until an admin saves', async () => {
    expect(await getContent(fakeDb(), 'tos')).toEqual(contentDefaults.tos);
  });

  it('saves valid data with the editor id', async () => {
    const db = fakeDb();
    const data = { eyebrow: 'E', title: 'T', intro: 'I' };
    expect(await saveContent(db, 'home', data, 'admin-1')).toEqual({ ok: true, data });
    expect(db.pageContent.upsert).toHaveBeenCalledWith({
      where: { key: 'home' },
      create: { key: 'home', data, updatedById: 'admin-1' },
      update: { data, updatedById: 'admin-1' },
    });
  });

  it('never stores invalid data', async () => {
    const db = fakeDb();
    const result = await saveContent(db, 'home', { eyebrow: '', title: 'T', intro: 'I' }, 'admin-1');
    expect(result.ok).toBe(false);
    expect(db.pageContent.upsert).not.toHaveBeenCalled();
  });

  it('hides links without a URL', async () => {
    const links = await getVisibleLinks(fakeDb({ data: contentDefaults.links }));
    expect(links.map((l) => l.id)).toEqual(['vgen', 'x', 'waiting-list']);
  });
});
