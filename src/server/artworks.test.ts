import { describe, expect, it } from 'vitest';
import { checkGalleryFile, isPublicGalleryKey } from './artworks';

describe('isPublicGalleryKey', () => {
  it('serves only gallery images with a safe name', () => {
    expect(isPublicGalleryKey('gallery/0b6f-12ab.webp')).toBe(true);
    for (const key of ['slips/abc/deposit-1.jpg', 'gallery/../slips/x.jpg', 'gallery/a.svg', 'gallery/A B.png', 'gallery/']) {
      expect(isPublicGalleryKey(key)).toBe(false);
    }
  });
});

describe('checkGalleryFile', () => {
  it('accepts web images up to 3 MB only', () => {
    expect(checkGalleryFile({ type: 'image/webp', size: 1000 })).toEqual({ ok: true, ext: 'webp' });
    expect(checkGalleryFile({ type: 'image/svg+xml', size: 1000 }).ok).toBe(false);
    expect(checkGalleryFile({ type: 'image/png', size: 0 }).ok).toBe(false);
    expect(checkGalleryFile({ type: 'image/png', size: 3 * 1024 * 1024 + 1 }).ok).toBe(false);
  });
});
