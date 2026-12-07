/** Payment slip rules. Pure, so they are unit tested without storage. */
export const SLIP_MAX_BYTES = 5 * 1024 * 1024;
export const SLIP_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as const;

export type SlipCheck = { ok: true; ext: string } | { ok: false; error: string };

export function checkSlip(file: { type: string; size: number }): SlipCheck {
  const ext = SLIP_TYPES[file.type as keyof typeof SLIP_TYPES];
  if (!ext) return { ok: false, error: 'รองรับเฉพาะไฟล์ JPG, PNG, WEBP' };
  if (file.size === 0) return { ok: false, error: 'ไฟล์ว่าง' };
  if (file.size > SLIP_MAX_BYTES) return { ok: false, error: 'ไฟล์ใหญ่เกิน 5 MB' };
  return { ok: true, ext };
}

/** New key per upload, so a re-upload never overwrites the old slip. */
export function slipKey(bookingId: string, paymentType: 'DEPOSIT' | 'FINAL', ext: string, id = crypto.randomUUID()): string {
  if (!/^[a-z0-9]+$/i.test(bookingId)) throw new Error('invalid bookingId');
  return `slips/${bookingId}/${paymentType.toLowerCase()}-${id}.${ext}`;
}
