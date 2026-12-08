'use server';

import { revalidatePath } from 'next/cache';
import { CONTENT_KEYS, type ContentKey } from '@/content/schemas';
import { checkGalleryFile, GALLERY_PREFIX } from '@/server/artworks';
import { saveContent } from '@/server/content';
import { getDb } from '@/server/db';
import { requireAdmin } from '@/server/session';
import { getFiles } from '@/server/storage';
import { parseAdminEmails } from '@/server/users';
import { contentFromForm, pricesFromForm } from './form-data';
import { clearMemo } from '@/server/memo';

/**
 * Every action here starts with requireAdmin(). Server actions are public HTTP
 * endpoints: hiding the button is not security, this check is.
 */

export type AdminState = { ok?: string; error?: string };

/** Pages read on every request; this clears the browser's router cache too. */
// Saves also clear this isolate's public-page cache; other isolates catch up within PUBLIC_TTL_MS.
const refreshSite = () => {
  clearMemo();
  revalidatePath('/', 'layout');
};

export async function setCommissionsOpen(open: boolean) {
  await requireAdmin();
  await getDb().setting.upsert({ where: { id: 1 }, create: { id: 1, commissionsOpen: open }, update: { commissionsOpen: open } });
  refreshSite();
}

export async function saveContentAction(key: ContentKey, _prev: AdminState, form: FormData): Promise<AdminState> {
  const admin = await requireAdmin();
  if (!CONTENT_KEYS.includes(key)) return { error: 'ไม่รู้จักหน้านี้' };
  const result = await saveContent(getDb(), key, contentFromForm[key](form), admin.id);
  if (!result.ok) return { error: result.errors.join('\n') };
  refreshSite();
  return { ok: 'บันทึกแล้ว' };
}

export async function savePrices(_prev: AdminState, form: FormData): Promise<AdminState> {
  await requireAdmin();
  const parsed = pricesFromForm(form);
  if (!parsed.ok) return { error: parsed.error };
  const db = getDb();
  const keep = parsed.rows.map((r) => r.id);
  await db.$transaction([
    ...parsed.rows.map(({ id, ...data }) =>
      db.commissionType.upsert({ where: { id }, create: { id, ...data }, update: data }),
    ),
    // Removed rows are hidden, never deleted: old bookings and artworks still point at them.
    db.commissionType.updateMany({ where: { id: { notIn: keep } }, data: { active: false } }),
  ]);
  refreshSite();
  return { ok: 'บันทึกราคาแล้ว' };
}

// ---------- Gallery ----------

const dim = (v: FormDataEntryValue | null) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 && n <= 10000 ? n : null;
};

const cleanTitle = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v.trim().slice(0, 120) : '');

const typeIdOrNull = (v: FormDataEntryValue | null) =>
  typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v) ? v : null;

export async function uploadArtwork(_prev: AdminState, form: FormData): Promise<AdminState> {
  await requireAdmin();
  const file = form.get('file');
  if (!(file instanceof File)) return { error: 'เลือกไฟล์รูป' };
  const check = checkGalleryFile(file);
  if (!check.ok) return { error: check.error };
  const width = dim(form.get('width'));
  const height = dim(form.get('height'));
  if (!width || !height) return { error: 'อ่านขนาดรูปไม่ได้ ลองเลือกไฟล์ใหม่' };
  const title = cleanTitle(form.get('title'));
  if (!title) return { error: 'กรอกชื่อภาพ (ใช้เป็น alt text ด้วย)' };

  // New random key per upload: never overwrites, and the URL can be cached forever.
  const imageKey = `${GALLERY_PREFIX}${crypto.randomUUID()}.${check.ext}`;
  await getFiles().upload(imageKey, file, { contentType: file.type });
  const db = getDb();
  const first = await db.artwork.findFirst({ orderBy: { sortOrder: 'asc' }, select: { sortOrder: true } });
  await db.artwork.create({
    data: {
      imageKey,
      title,
      width,
      height,
      commissionTypeId: typeIdOrNull(form.get('commissionTypeId')),
      sortOrder: (first?.sortOrder ?? 0) - 1, // newest first
    },
  });
  refreshSite();
  return { ok: 'อัปโหลดแล้ว' };
}

export async function updateArtwork(id: string, form: FormData) {
  await requireAdmin();
  const title = cleanTitle(form.get('title'));
  const sortOrder = Number(form.get('sortOrder'));
  await getDb().artwork.update({
    where: { id },
    data: {
      ...(title ? { title } : {}),
      commissionTypeId: typeIdOrNull(form.get('commissionTypeId')),
      published: form.get('published') === 'on',
      ...(Number.isInteger(sortOrder) ? { sortOrder } : {}),
    },
  });
  refreshSite();
}

export async function deleteArtwork(id: string) {
  await requireAdmin();
  const db = getDb();
  const art = await db.artwork.delete({ where: { id }, select: { imageKey: true } });
  await getFiles()
    .delete(art.imageKey)
    .catch(() => undefined); // the row is gone either way; an orphan file is harmless
  refreshSite();
}

// ---------- Team ----------

export async function addAdmin(_prev: AdminState, form: FormData): Promise<AdminState> {
  await requireAdmin();
  const email = String(form.get('email') ?? '')
    .trim()
    .toLowerCase();
  if (!email) return { error: 'กรอกอีเมล' };
  const db = getDb();
  const user = await db.user.findUnique({ where: { email }, select: { id: true, role: true } });
  if (!user) return { error: 'ไม่พบผู้ใช้นี้ ให้ทีมงานสมัครสมาชิกและยืนยันอีเมลก่อน' };
  if (user.role === 'ADMIN') return { ok: 'เป็นทีมงานอยู่แล้ว' };
  await db.user.update({ where: { id: user.id }, data: { role: 'ADMIN' } });
  revalidatePath('/admin/team');
  return { ok: `เพิ่ม ${email} เป็นทีมงานแล้ว` };
}

export async function removeAdmin(userId: string) {
  const me = await requireAdmin();
  if (userId === me.id) return; // cannot lock yourself out
  const db = getDb();
  const target = await db.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!target) return;
  if (parseAdminEmails(process.env.ADMIN_EMAILS).has(target.email)) return; // owners are set in env
  await db.user.update({ where: { id: userId }, data: { role: 'CLIENT' } });
  revalidatePath('/admin/team');
}
