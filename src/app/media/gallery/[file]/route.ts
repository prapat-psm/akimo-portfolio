import { GALLERY_PREFIX, isPublicGalleryKey } from '@/server/artworks';
import { getFiles } from '@/server/storage';

export const dynamic = 'force-dynamic';

/**
 * Public gallery images from the private "uploads" bucket. Only keys under gallery/
 * with a safe name are served, so payment slips (slips/...) can never leak here.
 * Keys are never reused (new upload = new key), so the browser may cache forever.
 */
export async function GET(_req: Request, ctx: RouteContext<'/media/gallery/[file]'>) {
  const { file } = await ctx.params;
  const key = GALLERY_PREFIX + file;
  if (!isPublicGalleryKey(key)) return new Response('Not found', { status: 404 });
  try {
    const stored = await getFiles().download(key);
    return new Response(stored.stream(), {
      headers: {
        'Content-Type': stored.type || 'application/octet-stream',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
