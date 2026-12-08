'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { bookingInputFromForm, bookingInputSchema, createBooking } from '@/server/bookings';
import { getContent, getTosVersion } from '@/server/content';
import { getDb } from '@/server/db';
import { allowAll } from '@/server/rate-limit';
import { bookingLimiter, clientIp, turnstileKeys } from '@/server/request';
import { getCurrentUser } from '@/server/session';
import { TURNSTILE_FIELD, verifyTurnstile } from '@/server/turnstile';
import { needsProfile } from '@/server/users';

/** `at` changes on every failed submit so the form can reset the one-time Turnstile widget. */
export type BookingFormState = { error?: string; fieldErrors?: Record<string, string[] | undefined>; at?: number };

const MESSAGES = {
  CLOSED: 'ตอนนี้ปิดรับงานอยู่',
  UNKNOWN_TYPE: 'ไม่พบประเภทงานนี้ กรุณาเลือกใหม่',
  DAILY_LIMIT: 'ส่งงานครบจำนวนต่อวันแล้ว ลองใหม่พรุ่งนี้',
} as const;

/**
 * Order of checks: who (session) → how often (rate limit) → human (Turnstile) →
 * what (zod) → business rules (createBooking). Cheap checks first; the database
 * is only touched after the request passed the anti-spam gates.
 */
export async function submitBooking(prev: BookingFormState, form: FormData): Promise<BookingFormState> {
  const state = await handle(form);
  return { ...state, at: (prev.at ?? 0) + 1 };
}

async function handle(form: FormData): Promise<BookingFormState> {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/commission/book');
  if (needsProfile(user)) redirect('/account/profile?next=/commission/book');

  const ip = await clientIp();
  if (!(await allowAll(bookingLimiter(), [`user:${user.id}`, ip && `ip:${ip}`]))) {
    return { error: 'ส่งถี่เกินไป รอสักครู่แล้วลองใหม่' };
  }

  const human = await verifyTurnstile(form.get(TURNSTILE_FIELD), {
    secret: turnstileKeys().secret,
    ip,
    expectedAction: 'booking',
  });
  if (!human.ok) return { error: 'ยืนยันว่าไม่ใช่บอทไม่ผ่าน กรุณาลองใหม่' };

  const parsed = bookingInputSchema.safeParse(bookingInputFromForm(form));
  if (!parsed.success) {
    return { error: 'กรุณาตรวจข้อมูลอีกครั้ง', fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const db = getDb();
  const [terms, tosVersion] = await Promise.all([getContent(db, 'commission'), getTosVersion(db)]);
  const result = await createBooking(db, parsed.data, {
    user,
    commercialMultiplier: terms.commercialMultiplier,
    tosVersion,
  });
  if (!result.ok) return { error: MESSAGES[result.error] };

  redirect(`/account?booked=${result.queueNo}`);
}
