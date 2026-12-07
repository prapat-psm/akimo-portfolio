import type { Db } from './db';

/** What the gallery grid needs for one image. */
export type GalleryItem = { id: string; src: string; title: string; typeName: string | null; width: number; height: number };

export const GALLERY_PREFIX = 'gallery/';
export const GALLERY_MAX_BYTES = 3 * 1024 * 1024;
export const GALLERY_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as const;

/** Public URL of a stored gallery image (served by src/app/media/gallery/[file]/route.ts). */
export function galleryUrl(imageKey: string): string {
  return `/media/${imageKey}`;
}

/** Only `gallery/<safe-name>.<jpg|png|webp>` may be served publicly; slips never. */
export function isPublicGalleryKey(key: string): boolean {
  return /^gallery\/[a-z0-9-]{1,80}\.(jpg|png|webp)$/.test(key);
}

export function checkGalleryFile(file: { type: string; size: number }): { ok: true; ext: string } | { ok: false; error: string } {
  const ext = GALLERY_TYPES[file.type as keyof typeof GALLERY_TYPES];
  if (!ext) return { ok: false, error: 'รองรับเฉพาะ JPG, PNG, WEBP' };
  if (file.size === 0) return { ok: false, error: 'ไฟล์ว่าง' };
  if (file.size > GALLERY_MAX_BYTES) return { ok: false, error: 'ไฟล์ใหญ่เกิน 3 MB (ย่อรูปเหลือด้านยาว ~1200px ก่อน)' };
  return { ok: true, ext };
}

export async function getPublishedArtworks(db: Pick<Db, 'artwork'>, take?: number): Promise<GalleryItem[]> {
  const rows = await db.artwork.findMany({
    where: { published: true },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    take,
    select: { id: true, imageKey: true, title: true, width: true, height: true, commissionType: { select: { name: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    src: galleryUrl(r.imageKey),
    title: r.title,
    typeName: r.commissionType?.name ?? null,
    width: r.width,
    height: r.height,
  }));
}
