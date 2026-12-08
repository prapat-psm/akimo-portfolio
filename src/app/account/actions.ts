'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { safeNext } from '@/lib/safe-next';
import { getAuth } from '@/server/auth';
import { getDb } from '@/server/db';
import { requireUser } from '@/server/session';

export async function signOut() {
  await getAuth().signOut();
  redirect('/');
}

const profileSchema = z.object({
  firstName: z.string().trim().min(1, 'กรอกชื่อ').max(60),
  lastName: z.string().trim().min(1, 'กรอกนามสกุล').max(60),
});

export type ProfileState = { error?: string };

export async function updateProfile(_prev: ProfileState, form: FormData): Promise<ProfileState> {
  const user = await requireUser('/account/profile');
  const parsed = profileSchema.safeParse({ firstName: form.get('firstName'), lastName: form.get('lastName') });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง' };
  await getDb().user.update({ where: { id: user.id }, data: parsed.data });
  const next = form.get('next');
  redirect(safeNext(typeof next === 'string' ? next : null));
}
