import type { Metadata } from 'next';
import { GalleryGrid } from '@/components/gallery-grid';
import { getPublishedArtworks } from '@/server/artworks';
import { getDb } from '@/server/db';

export const metadata: Metadata = { title: 'ผลงาน' };

export default async function GalleryPage() {
  const artworks = await getPublishedArtworks(getDb());
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-medium">ผลงาน</h1>
      <GalleryGrid items={artworks} />
    </div>
  );
}
