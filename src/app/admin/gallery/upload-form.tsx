'use client';

import { useState } from 'react';
import { ui } from '@/components/ui';
import { uploadArtwork } from '../actions';
import { AdminForm } from '../admin-form';

/** Reads the image size in the browser so the gallery can reserve space (no layout shift). */
export function UploadForm({ types }: { types: { id: string; name: string }[] }) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  function onFile(file: File | undefined) {
    setSize(null);
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      setSize({ w: img.naturalWidth, h: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  return (
    <AdminForm action={uploadArtwork} submit="อัปโหลด" encType="multipart/form-data">
      <label className={ui.label}>
        ไฟล์รูป (JPG/PNG/WEBP ไม่เกิน 3 MB ด้านยาว ~1200px)
        <input
          name="file"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          required
          onChange={(e) => onFile(e.target.files?.[0])}
          className={ui.input}
        />
      </label>
      {size && (
        <p className="text-sm text-ink-muted">
          {size.w}×{size.h}px{Math.max(size.w, size.h) > 1600 && ' · ใหญ่เกินจำเป็น ควรย่อก่อน'}
        </p>
      )}
      <input type="hidden" name="width" value={size?.w ?? ''} />
      <input type="hidden" name="height" value={size?.h ?? ''} />
      <label className={ui.label}>
        ชื่อภาพ (ใช้เป็นคำอธิบายรูปด้วย)
        <input name="title" maxLength={120} required className={ui.input} />
      </label>
      <label className={ui.label}>
        แบบงาน
        <select name="commissionTypeId" className={ui.input} defaultValue="">
          <option value="">ไม่ระบุ</option>
          {types.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
    </AdminForm>
  );
}
