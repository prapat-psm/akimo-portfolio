import { SubmitButton } from '@/components/submit-button';
import Image from 'next/image';
import { ui } from '@/components/ui';
import { galleryUrl } from '@/server/artworks';
import { getDb } from '@/server/db';
import { requireAdmin } from '@/server/session';
import { deleteArtwork, updateArtwork } from '../actions';
import { UploadForm } from './upload-form';

export default async function AdminGallery() {
  await requireAdmin();
  const db = getDb();
  const [types, artworks] = await Promise.all([
    db.commissionType.findMany({ orderBy: { sortOrder: 'asc' }, select: { id: true, name: true } }),
    db.artwork.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }] }),
  ]);

  return (
    <div className="flex flex-col gap-8">
      <section className="flex max-w-xl flex-col gap-4">
        <h1 className="text-2xl font-medium">ผลงาน</h1>
        <UploadForm types={types} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-medium">ทั้งหมด {artworks.length} รูป</h2>
        <p className="text-sm text-ink-muted">ลำดับน้อยขึ้นก่อน · หน้าแรกแสดง 6 รูปแรก</p>
        <ul className="grid gap-4 sm:grid-cols-2">
          {artworks.map((a) => (
            <li key={a.id} className={`${ui.card} flex gap-4`}>
              <Image src={galleryUrl(a.imageKey)} alt={a.title} width={a.width} height={a.height} className="h-28 w-24 rounded-xl object-cover" />
              <div className="flex flex-1 flex-col gap-2">
                <form action={updateArtwork.bind(null, a.id)} className="flex flex-col gap-2 text-sm">
                  <input name="title" defaultValue={a.title} maxLength={120} className={ui.input} aria-label="ชื่อภาพ" />
                  <div className="flex flex-wrap items-center gap-2">
                    <select name="commissionTypeId" defaultValue={a.commissionTypeId ?? ''} className={ui.input} aria-label="แบบงาน">
                      <option value="">ไม่ระบุ</option>
                      {types.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                    <input name="sortOrder" type="number" defaultValue={a.sortOrder} className={`${ui.input} w-20`} aria-label="ลำดับ" />
                    <label className="flex items-center gap-1">
                      <input type="checkbox" name="published" defaultChecked={a.published} /> แสดง
                    </label>
                  </div>
                  <SubmitButton className={ui.buttonGhost}>บันทึก</SubmitButton>
                </form>
                <form action={deleteArtwork.bind(null, a.id)}>
                  <SubmitButton pendingLabel="กำลังลบ…" className="text-sm text-red-800 underline">ลบรูปนี้</SubmitButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
