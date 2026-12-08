import type { BookingStatus } from '@/generated/prisma/enums';

/** Thai label for every status, shown to clients and admins. */
export const STATUS_LABEL: Record<BookingStatus, string> = {
  PENDING: 'รอ Akimo ตอบรับ',
  ACCEPTED: 'รับงานแล้ว กำลังร่าง',
  DEPOSIT_DUE: 'รอโอนมัดจำ',
  IN_PROGRESS: 'กำลังวาด',
  FINAL_DUE: 'รอชำระส่วนที่เหลือ',
  COMPLETED: 'เสร็จแล้ว',
  REJECTED: 'ไม่รับงาน',
  CANCELLED: 'ยกเลิก',
};

/** The normal path of a job, in order. REJECTED / CANCELLED leave this path. */
export const STAGES = [
  { status: 'PENDING', short: 'ส่งคำขอ' },
  { status: 'ACCEPTED', short: 'ร่างภาพ' },
  { status: 'DEPOSIT_DUE', short: 'มัดจำ 50%' },
  { status: 'IN_PROGRESS', short: 'ลงสี' },
  { status: 'FINAL_DUE', short: 'ชำระส่วนที่เหลือ' },
  { status: 'COMPLETED', short: 'ส่งไฟล์' },
] as const satisfies readonly { status: BookingStatus; short: string }[];

export type StageState = 'done' | 'current' | 'todo';

/** done / current / todo for each stage, or null when the job left the normal path. */
export function stageStates(status: BookingStatus): StageState[] | null {
  const current = STAGES.findIndex((s) => s.status === status);
  if (current === -1) return null;
  return STAGES.map((_, i) => (i < current ? 'done' : i === current ? (status === 'COMPLETED' ? 'done' : 'current') : 'todo'));
}

/** What the client should do now, if anything. */
export function clientAction(status: BookingStatus): string | null {
  switch (status) {
    case 'DEPOSIT_DUE':
      return 'โอนมัดจำ 50% ตามที่ Akimo แจ้งทางอีเมล';
    case 'FINAL_DUE':
      return 'ชำระส่วนที่เหลือ 50% เพื่อรับไฟล์เต็ม';
    default:
      return null;
  }
}
