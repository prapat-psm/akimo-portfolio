# Roadmap: ระบบติดตามสถานะงานที่จ้าง

เป้าหมาย: คนจ้างเปิดหน้า "บัญชี" แล้วรู้ทันทีว่างานอยู่ขั้นไหน ต้องทำอะไรต่อ และได้อีเมลเมื่อสถานะเปลี่ยน
Akimo เปลี่ยนสถานะได้จากหลังบ้านในคลิกเดียว

## มีอยู่แล้ว
- `Booking.status` 8 ค่า: PENDING → ACCEPTED → DEPOSIT_DUE → IN_PROGRESS → FINAL_DUE → COMPLETED (+ REJECTED, CANCELLED)
- `/account` แสดงรายการงานพร้อมสถานะภาษาไทย
- ตาราง `Payment` (มัดจำ / ส่วนที่เหลือ, `slipKey`) ยังไม่มีหน้าใช้งาน

## ขั้นที่ 1: หน้า "รายละเอียดงาน" + timeline (ฝั่งคนจ้าง) ✅ ทำแล้ว
- `/account/bookings/[queueNo]`: ข้อมูลงาน, ราคา snapshot, brief
- Stepper 6 ขั้น ไฮไลต์ขั้นปัจจุบัน และบอก "สิ่งที่คุณต้องทำ" เช่น DEPOSIT_DUE → "โอนมัดจำ 50% แล้วแนบสลิป"
- ตรวจสิทธิ์: เจ้าของงานหรือแอดมินเท่านั้น (ไม่เจอ → `notFound()`)
- Test: vitest ฟังก์ชัน `nextAction(status)` + dom test ของ stepper

## ขั้นที่ 2: ประวัติสถานะ (audit log)
- ตารางใหม่ `BookingEvent { id, bookingId, fromStatus, toStatus, note?, actorId, createdAt }`
- ทุกการเปลี่ยนสถานะเขียนผ่าน `changeBookingStatus()` ตัวเดียวใน `src/server/bookings.ts`
- กฎการเปลี่ยนสถานะเป็น state machine (เช่น PENDING ไป COMPLETED ตรงๆ ไม่ได้) + unit test ครบทุกเส้น
- Timeline แสดงวันที่ของแต่ละขั้นจากตารางนี้

## ขั้นที่ 3: หลังบ้านจัดการงาน (Akimo)
- `/admin/bookings`: กรองตามสถานะ, ปุ่ม "ขั้นต่อไป", ใส่ราคาสุดท้าย (`finalPriceThbMinor`), หมายเหตุถึงลูกค้า
- ปฏิเสธ / ยกเลิกต้องใส่เหตุผล

## ขั้นที่ 4: แนบสลิป + ตรวจสลิป
- คนจ้างอัปโหลดสลิปในขั้น DEPOSIT_DUE / FINAL_DUE → Neon storage bucket `uploads` (private)
- แอดมินดูสลิปผ่าน route ที่ตรวจสิทธิ์ กด "ยืนยัน" → สถานะเลื่อนอัตโนมัติ (DEPOSIT_DUE → IN_PROGRESS, FINAL_DUE → COMPLETED)

## ขั้นที่ 5: แจ้งเตือนอีเมล
- ส่งอีเมลเมื่อสถานะเปลี่ยน (Gmail API, ผ่าน interface `Mailer`)
- ส่งหลัง commit DB สำเร็จ, ส่งไม่ผ่านไม่ทำให้การเปลี่ยนสถานะล้ม (log ไว้)

## ขั้นที่ 6 (ภายหลัง)
- Badge "มีอัปเดตใหม่" ใน header, ไฟล์ WIP/ผลงานให้ดาวน์โหลดหลังจ่ายครบ, ลิงก์ติดตามงาน VGen import

ลำดับแนะนำ: 1 → 2 → 3 → 4 → 5 (แต่ละขั้นเป็น PR แยก ผ่าน CI 7 checks)
