# Phase 2: ตั้งค่าก่อน merge (login, ฟอร์มจ้างงาน, หลังบ้าน)

PR นี้ทำให้ทุกหน้าอ่านข้อมูลจาก database ตอนเปิดหน้า ถ้า merge ก่อนตั้งค่า เว็บจริงจะ error 500
(CI deploy อัตโนมัติหลัง merge) ทำตามลำดับนี้บน Mac ก่อน merge

## 1. Migration (เพิ่มตาราง page_contents, artworks)

```bash
pnpm install
pnpm db:migrate   # รัน vitest db ก่อน แล้วค่อย prisma migrate deploy
```

Migration นี้แค่ "เพิ่มตาราง" ไม่แก้ของเดิม รันก่อน merge ได้ปลอดภัย (โค้ดเก่าไม่ใช้ตารางนี้)

## 2. Neon Auth

ใน Neon Console → Auth ของ branch `production`

- เปิด Google provider (ใส่ Client ID/Secret จาก Google Cloud Console)
- เพิ่ม trusted domain: `https://akimo-portfolio.akimo-art.workers.dev` และ `http://localhost:3000`
- แนะนำเปิด "Verify email at signup": หลังบ้านเข้าได้เฉพาะอีเมลที่ยืนยันแล้ว

## 3. Turnstile

Cloudflare Dashboard → Turnstile → Add widget → domain `akimo-portfolio.akimo-art.workers.dev`
(และ `localhost` ถ้าอยากเทสด้วย key จริง) ได้ Site key + Secret key

ตอน `pnpm dev` ไม่ต้องตั้ง: ใช้ test key ของ Cloudflare ที่ผ่านเสมอ (`src/server/turnstile.ts`)
แต่ production ถ้าไม่ตั้งจะ error ทันที (ตั้งใจ ไม่ให้เว็บจริงไม่มีกันบอท)

## 4. Worker secrets

```bash
pnpm exec wrangler secret put DATABASE_URL            # pooled URL (-pooler)
pnpm exec wrangler secret put NEON_AUTH_BASE_URL
pnpm exec wrangler secret put NEON_AUTH_COOKIE_SECRET # openssl rand -base64 32
pnpm exec wrangler secret put AWS_ENDPOINT_URL_S3
pnpm exec wrangler secret put AWS_REGION
pnpm exec wrangler secret put AWS_ACCESS_KEY_ID
pnpm exec wrangler secret put AWS_SECRET_ACCESS_KEY
pnpm exec wrangler secret put ADMIN_EMAILS            # อีเมล Akimo,อีเมลเรา
pnpm exec wrangler secret put TURNSTILE_SITE_KEY
pnpm exec wrangler secret put TURNSTILE_SECRET_KEY
```

ค่าของ Neon มาจาก `.env.local` (`neon env pull`) ห้าม commit ไฟล์นั้น

## 5. หลัง merge

1. เข้า `/login` ด้วยอีเมลใน `ADMIN_EMAILS` (ต้องยืนยันอีเมลแล้ว) → `/account` จะมีปุ่ม "หลังบ้าน"
2. `/admin` → กด "เปิดรับงาน" (ค่าเริ่มต้นปิด)
3. เพิ่มทีมงานที่ `/admin/team` (ให้ทีมงานสมัครสมาชิกก่อน)

## ภาพรวมความปลอดภัย

| ชั้น | อยู่ที่ |
|---|---|
| ใครเป็น admin | `role = ADMIN` ในตาราง users **และ** อีเมลยืนยันแล้ว (`src/server/users.ts`) |
| เจ้าของ | `ADMIN_EMAILS` ถูกตั้งเป็น ADMIN ทุกครั้งที่ login, ลบออกจากหน้าเว็บไม่ได้ |
| หน้า admin | `requireAdmin()` ใน layout + ทุก page (คนที่ไม่ใช่ admin เห็น 404) |
| Server action | ทุก action ใน `src/app/admin/actions.ts` เริ่มด้วย `requireAdmin()` (มี test บังคับ) |
| ฟอร์มจ้างงาน | session → rate limit (user + IP) → Turnstile → zod → เช็คเปิดรับงาน/ราคาจาก DB → จำกัด 3 งาน/วัน |
| กดส่งซ้ำ | `idempotencyKey` unique: ส่งซ้ำได้งานเดิม ไม่เกิดงานซ้อน |
| รูปผลงาน | `/media/gallery/<file>` เสิร์ฟได้เฉพาะ key `gallery/...` สลิปใน `slips/` หลุดไม่ได้ |
| Redirect หลัง login | `safeNext()` รับเฉพาะ path ในเว็บเรา (กัน open redirect) |

## ขนาด Worker

Free plan อัปโหลดได้ไม่เกิน 3 MB (gzip) ตอนนี้ ~2.5 MB
- Prisma ใช้ `compilerBuild = "small"` (WASM เล็กลงครึ่งหนึ่ง)
- `outputFileTracingExcludes` ใน `next.config.ts` ตัดไฟล์ที่ไม่ได้ใช้ (Prisma CLI, PGlite ฯลฯ)
- CI job `build` เช็คขนาดทุก PR ถ้าเกิน 3 MB จะแดง
