# Security และ Testing: คู่มือสอน

คู่มือนี้อธิบายว่าโปรเจกต์ป้องกัน database และข้อมูลลับอย่างไร ทำไมถึงออกแบบแบบนี้ และให้ลองทำเองได้ทีละขั้น
อ่านจบแล้วควรตอบได้ว่า:

- ทำไมต้องมี test ก่อนรัน `migrate` หรือ `seed`
- test แต่ละตัวป้องกันความเสียหายแบบไหน
- เวลาสร้าง migration ใหม่ต้องทำอะไรบ้าง
- จะเขียน test แบบนี้เองสำหรับโปรเจกต์อื่นได้อย่างไร

> ไฟล์ที่เกี่ยวข้อง: `prisma/tests/*.test.ts`, `src/server/db-url.ts`, `src/server/db-url.test.ts`,
> `prisma/migration-checksums.json`, `vitest.config.mts` (project `db`), `package.json` (script `db:*`)

---

## 1. ปัญหาที่เราจะป้องกัน (threat model)

ก่อนเขียน test ด้านความปลอดภัย ต้องตอบก่อนว่า **"อะไรพังได้ และพังแล้วเสียหายแค่ไหน"**

| ความเสี่ยง | ตัวอย่างเหตุการณ์ | ความเสียหาย |
|---|---|---|
| ข้อมูลหาย | migration มี `DROP COLUMN "brief"` ติดไปโดยไม่ตั้งใจ | รายละเอียดงานของลูกค้าหายทั้งหมด |
| แก้ migration เก่า | แก้ไฟล์ migration ที่ deploy ไปแล้ว | DB บนเครื่องแต่ละคนกับ production ไม่ตรงกัน |
| Schema drift | แก้ `schema.prisma` แต่ลืมสร้าง migration | โค้ดเรียกคอลัมน์ที่ไม่มีอยู่จริง เว็บพังตอน runtime |
| สิทธิ์รั่ว | migration มี `GRANT ALL ... TO PUBLIC` | ใครก็อ่านหรือเขียนตารางได้ |
| Secret หลุด | commit `.env.local` หรือฝัง connection string ไว้ในโค้ด | คนอื่นเข้า database ได้เต็มสิทธิ์ |
| SQL injection | `db.$queryRawUnsafe("... " + input)` | ผู้ใช้สั่ง SQL เองได้ |
| ต่อ DB แบบไม่เข้ารหัส | URL ไม่มี `sslmode=require` | รหัสผ่านและข้อมูลวิ่งบนเน็ตแบบอ่านออก |
| Seed ลบข้อมูลจริง | seed ใช้ `deleteMany()` แล้วสร้างใหม่ | ราคาหรือการตั้งค่าที่ Akimo แก้ใน admin หายหมด |

**หลักคิด:** เราไม่ได้พยายามจับทุกอย่าง เราเลือกจับสิ่งที่ **เกิดง่าย** (พลาดกันบ่อย) และ **เสียหายแรง** (ย้อนกลับยาก)

---

## 2. ภาพรวม: ด่านตรวจก่อนแตะ database

```
pnpm db:migrate / db:migrate:dev / db:seed
          │
          ▼
   pnpm db:check   ← vitest project "db" (offline ไม่ต่อ DB)
          │
     ผ่านทุกข้อ? ── ไม่ ──► หยุดทันที ยังไม่แตะ database
          │
          ใช่
          ▼
   prisma migrate deploy / prisma db seed
          │
          ▼
   assertSafeDatabaseUrl()  ← เช็ก URL อีกรอบก่อนต่อจริง
```

ดูใน `package.json`:

```json
"db:check": "vitest run --project db",
"db:migrate": "pnpm db:check && prisma migrate deploy",
"db:seed": "pnpm db:check && prisma db seed",
```

`&&` แปลว่า "คำสั่งขวาจะรันก็ต่อเมื่อคำสั่งซ้ายสำเร็จ" ถ้า test ไม่ผ่าน คำสั่งก็จะไม่ไปถึง Prisma เลย

### ทำไมต้อง offline

test ในด่านนี้ **ห้ามต่อ database จริง** (ยกเว้น PGlite ที่สร้างใน memory แล้วทิ้ง ดูหัวข้อ 3.1) เพราะ:

1. **เร็ว:** ทั้งชุดใช้เวลาไม่กี่วินาที เลยรันได้ทุกครั้งโดยไม่มีใครรำคาญ
2. **ปลอดภัย:** test ที่ตั้งใจจะกันไม่ให้ทำร้าย DB ไม่ควรแตะ DB เสียเอง
3. **รันได้ทุกที่:** CI ไม่มี secret ของ database ก็ยังรันได้ (ผ่าน `pnpm test`)

---

## 3. ด่านตรวจทีละตัว

แต่ละหัวข้อเรียงเป็น **ปัญหา → วิธีจับ → ข้อความตอน fail → วิธีแก้**

### 3.1 Schema ต้องตรงกับ migrations (`prisma/tests/migrations.test.ts`)

**ปัญหา:** เพิ่ม field ใน `schema.prisma` แต่ลืมรัน `pnpm db:migrate:dev` ทำให้ Prisma client รู้จักคอลัมน์นี้แล้ว แต่ใน database ยังไม่มี

**วิธีจับ:** ใช้ `prisma migrate diff --from-migrations prisma/migrations --to-schema prisma/schema.prisma --exit-code`

คำสั่งนี้ต้องมี **shadow database** (DB ชั่วคราวที่ Prisma ใช้ replay migration ทุกไฟล์แล้วดูผลลัพธ์)
แต่เราไม่อยากต่อ DB จริง test เลยใช้ **PGlite** ซึ่งเป็น Postgres ตัวจริงที่ compile เป็น WebAssembly และรันอยู่ใน memory ของ test:

1. `beforeAll` เปิด PGlite พร้อม socket server ที่ `127.0.0.1` บน port สุ่ม
2. ส่ง URL ของ PGlite ให้ Prisma ทาง `SHADOW_DATABASE_URL` (ดู `prisma.config.ts`)
   และเขียนทับ `DATABASE_URL` / `DATABASE_URL_UNPOOLED` ด้วย URL ที่ใช้ไม่ได้ เพื่อให้ **ไม่มีทางไปถึง Neon**
3. Prisma replay migration ลง PGlite แล้วเทียบกับ `schema.prisma`
   - exit code `0` แปลว่าตรงกัน
   - exit code `2` แปลว่ามีการเปลี่ยนแปลงใน schema ที่ยังไม่มี migration
4. `afterAll` ปิด server และทิ้ง PGlite ไปทั้งก้อน

วิธีนี้จับได้ครบทุกแบบ ทั้งตาราง คอลัมน์ ชนิดข้อมูล index enum และ foreign key

มี test คู่กันอีกตัว ("detects a schema change that has no migration") ที่แอบเพิ่ม field ลงใน schema ชั่วคราว
แล้วเช็กว่าได้ exit code `2` จริง เป็นตัวอย่างของหลัก "test the test" ในหัวข้อ 5

> ทำไม function `diff` ใน test ถึงเป็น async? เพราะ PGlite server รันอยู่ใน process เดียวกับ test
> ถ้าเรียก Prisma แบบ sync (`execFileSync`) event loop จะถูกบล็อก server ก็จะตอบ Prisma ไม่ได้ แล้วค้างกันทั้งคู่ (deadlock)

**วิธีแก้เมื่อ fail:** รัน `pnpm db:migrate:dev --name <ชื่อการเปลี่ยนแปลง>`

### 3.2 ห้ามแก้ migration ที่ apply ไปแล้ว (checksum)

**ปัญหา:** migration ที่รันบน production ไปแล้ว ถ้ากลับไปแก้ไฟล์ production จะไม่รันซ้ำ
ผลคือ DB ที่สร้างใหม่ (เช่นของเพื่อนร่วมทีม) กับ production จะไม่เหมือนกันอีกต่อไป

**วิธีจับ:** เก็บ SHA-256 ของ `migration.sql` แต่ละไฟล์ไว้ใน `prisma/migration-checksums.json`

```json
{
  "20261203000000_init": "db90122c..."
}
```

test คำนวณ hash ใหม่ทุกครั้งแล้วเทียบ ถ้าแก้ไฟล์แม้แต่ตัวอักษรเดียว hash ก็จะเปลี่ยนแล้ว test จะ fail

**ผลพลอยได้:** migration ใหม่ที่ยังไม่ได้ใส่ hash ก็จะ fail ด้วย ทำให้ต้องมีคน **อ่าน SQL** แล้วใส่ hash เอง
ก่อนจะ deploy ได้ เป็นการบังคับ review ไปในตัว

**ข้อความตอน fail (migration ใหม่):**

```
New migration 20261208000000_add_x: review its SQL, then add
"20261208000000_add_x": "<hash>" to prisma/migration-checksums.json
```

test บอกบรรทัดที่ต้องเพิ่มมาให้เลย คัดลอกไปวางได้ทันที

### 3.3 SQL ที่ทำข้อมูลหาย ต้องประกาศเจตนา

**ปัญหา:** Prisma สร้าง `DROP COLUMN` ให้อัตโนมัติเวลาเราลบ field ออกจาก schema คนมักไม่ทันสังเกต

**วิธีจับ:** ตัด comment ออกจาก SQL แล้วหาคำสั่งพวกนี้ด้วย regex:

| คำสั่ง | ทำไมอันตราย |
|---|---|
| `DROP TABLE` / `DROP COLUMN` / `DROP SCHEMA` / `DROP TYPE` | ข้อมูลหายถาวร |
| `TRUNCATE` / `DELETE FROM` | ลบแถวทั้งหมด |
| `UPDATE ... SET` | เขียนทับข้อมูลเดิม |
| `ALTER COLUMN ... TYPE` | แปลงชนิดข้อมูล อาจตัดทอนหรือล้มกลางทาง |
| `RENAME` | โค้ดเวอร์ชันเก่าที่ยังรันอยู่จะพังทันที |

**ข้อสังเกต:** `ON DELETE CASCADE` ใน foreign key **ไม่ถูกนับ** เพราะ regex หา `DELETE FROM` ไม่ใช่คำว่า `DELETE` เฉยๆ
มี test ที่เขียนไว้ยืนยันพฤติกรรมนี้โดยเฉพาะ (ดูหัวข้อ 5 "test the test")

**ถ้าตั้งใจจะทำจริง:** ใส่บรรทัดนี้ในไฟล์ migration (เหตุผลต้องยาว 10 ตัวอักษรขึ้นไป)

```sql
-- allow-destructive: ย้ายข้อมูลไป "notes" แล้วใน migration 2026xxxx_copy_notes
ALTER TABLE "bookings" DROP COLUMN "brief";
```

**แนวคิด:** เราไม่ได้ห้ามเด็ดขาด แต่ทำให้ "อันตราย" ต้อง **ตั้งใจ** และ **มีเหตุผลเขียนไว้** ให้คนอ่านทีหลังเข้าใจ

### 3.4 ห้ามแตะสิทธิ์และ schema ของคนอื่น

ข้อนี้ **ห้ามเด็ดขาด** ไม่มีข้อยกเว้น:

- `GRANT` / `REVOKE`: เปลี่ยนว่าใครเข้าถึงอะไรได้
- `CREATE/ALTER/DROP ROLE|USER`: สร้างหรือแก้บัญชีใน database
- `DISABLE ROW LEVEL SECURITY`: ปิดการกันแถว
- `SECURITY DEFINER`: function ที่รันด้วยสิทธิ์ของคนสร้าง (ช่องทางยกระดับสิทธิ์ยอดนิยม)
- `COPY ... PROGRAM`, `dblink`, foreign server: ให้ DB รันคำสั่ง OS หรือต่อออกไปข้างนอก
- schema `neon_auth`: Neon Auth เป็นเจ้าของ ถ้าเราไปแก้ ระบบ login อาจพังได้
- `PASSWORD '...'` หรือ secret ที่ฝังไว้ใน SQL

เรื่องสิทธิ์ควรจัดการใน Neon console ไม่ใช่ใน migration ที่ใครก็แก้ผ่าน PR ได้

### 3.5 Secret ต้องไม่เข้า git (`prisma/tests/security.test.ts`)

**วิธีจับ:** ใช้ `git ls-files` ดูไฟล์ที่ git track อยู่จริง แล้วเช็กว่า

1. ไม่มี `.env*` หรือ `.dev.vars*` ที่ถูก track (ยกเว้นไฟล์ `*.example`)
2. `git check-ignore` ยืนยันว่า `.env`, `.env.local`, `.env.production`, `.dev.vars` ถูก ignore จริง
   (เผื่อมีคนแก้ `.gitignore` พลาด)
3. ไม่มีไฟล์ไหนใน repo มีรูปแบบ `postgres://user:password@host`
   ยกเว้น host ที่เป็นตัวอย่าง ได้แก่ `localhost`, `host` เฉยๆ หรือชื่อที่มีคำว่า `example`
   ตอนเขียนคู่มือนี้ test ก็จับ URL ตัวอย่างในไฟล์นี้ได้จริง เลยต้องเปลี่ยนไปใช้ host `ep-example...` แทน

> **ถ้า secret หลุดเข้า git ไปแล้ว:** ลบไฟล์ออกอย่างเดียวไม่พอ เพราะยังอยู่ใน history
> ต้อง **rotate** (เปลี่ยนรหัสใหม่) ที่ Neon console ทันที แล้วค่อยลบออกจาก repo

### 3.6 SQL injection

Prisma ป้องกัน injection ให้อัตโนมัติ **ถ้าใช้ถูกวิธี**:

```ts
// ✅ ปลอดภัย: tagged template ค่า ${email} ถูกส่งเป็น parameter ไม่ได้ต่อเป็น string
await db.$queryRaw`SELECT * FROM users WHERE email = ${email}`;

// ❌ อันตราย: ต่อ string เอง ผู้ใช้ใส่ ' OR 1=1 -- ก็เห็นทุกแถว
await db.$queryRawUnsafe(`SELECT * FROM users WHERE email = '${email}'`);

// ❌ อันตรายเหมือนกัน: เรียกแบบฟังก์ชันแทน tagged template
await db.$queryRaw(sqlString);
```

test สแกนโค้ดทุกไฟล์ (ยกเว้น `src/generated/`) แล้ว fail ถ้าเจอ `$queryRawUnsafe`, `$executeRawUnsafe`
หรือ `$queryRaw(` / `$executeRaw(` ที่เรียกแบบมีวงเล็บ

### 3.7 Connection string ต้องปลอดภัย (`src/server/db-url.ts`)

ฟังก์ชัน `assertSafeDatabaseUrl(url, name)` ถูกเรียกใน seed และ smoke test **ก่อนต่อ database**:

- ต้องขึ้นต้นด้วย `postgres://` หรือ `postgresql://`
- ต้องมี username, password และชื่อ database
- ถ้า host ไม่ใช่ localhost ต้องมี `sslmode=require`, `verify-ca` หรือ `verify-full`
  (`prefer` ใช้ไม่ได้ เพราะถ้า TLS ล้ม จะยอมตกไปใช้ TCP ธรรมดาที่ไม่เข้ารหัส)

**จุดสำคัญ:** ข้อความ error **ไม่มี URL หรือรหัสผ่านติดไป**:

```
Error: DATABASE_URL_UNPOOLED must use sslmode=require (or verify-ca / verify-full) for a remote host.
```

เพราะ error มักไปโผล่ใน log, CI หรือ screenshot ที่ส่งให้คนอื่นดู

ส่วน `redactDatabaseUrls(text)` เปลี่ยน `postgresql://user:pass@host` ให้เป็น `postgresql://<redacted>@host`
seed ใช้ฟังก์ชันนี้กับทุก error ก่อนพิมพ์ เพราะ error ของ Prisma บางครั้งมี connection string ติดมาด้วย

test ฝั่ง env (`security.test.ts`) ยังเช็ก `.env.local` บนเครื่องด้วย (ถ้ามีไฟล์):

- `DATABASE_URL` ต้องเป็น host แบบ `-pooler`: แอปบน Workers เปิด connection ใหม่ทุก request เลยต้องผ่าน pooler
- `DATABASE_URL_UNPOOLED` ต้อง **ไม่ใช่** pooler: `migrate` ต้องใช้ connection ตรง

### 3.8 Seed ต้องไม่ลบข้อมูล (`prisma/tests/seed.test.ts`)

- seed ใช้ได้แค่ `upsert` (มีก็อัปเดต ไม่มีก็สร้าง) ห้าม `delete`, `deleteMany`, raw SQL, `TRUNCATE` หรือ `DROP`
- settings ใช้ `upsert` พร้อม `update: {}` ถ้ามีแถวอยู่แล้วจะไม่แก้อะไรเลย
  ถ้า Akimo เปิดรับงานไว้ การรัน seed ซ้ำจะไม่ปิดหรือเปิดให้เอง
- ตรวจข้อมูลราคาด้วย:
  - id เป็น slug ที่ไม่ซ้ำกัน
  - ราคาเป็นจำนวนเต็มบวก
  - ราคาไม่เกิน 2,147,483,647 ซึ่งเป็นค่าสูงสุดของ Postgres `integer`

---

## 4. Workflow: สร้าง migration ใหม่อย่างปลอดภัย

```bash
# 1) แก้ prisma/schema.prisma

# 2) สร้าง migration และ apply กับ DB สำหรับ dev
pnpm db:migrate:dev --name add_booking_notes

# 3) อ่าน SQL ที่ Prisma สร้างให้ทุกบรรทัด
cat prisma/migrations/*_add_booking_notes/migration.sql

# 4) รันด่านตรวจ test checksum จะ fail พร้อมบอกบรรทัดที่ต้องเพิ่ม
pnpm db:check

# 5) คัดลอกบรรทัดนั้นไปใส่ใน prisma/migration-checksums.json แล้วรันซ้ำจนผ่าน
pnpm db:check

# 6) commit ทั้ง schema, โฟลเดอร์ migration และ checksums ไว้ใน commit เดียวกัน แล้วเปิด PR
```

ถ้าขั้นที่ 4 บอกว่ามี destructive statement ให้หยุดคิดก่อน:

- ตั้งใจลบจริงไหม?
- ข้อมูลเดิมย้ายไปไว้ที่อื่นแล้วหรือยัง?
- ถ้า deploy แล้วต้องย้อนกลับ จะทำอย่างไร? (Neon มี branch และ point-in-time restore ไว้ช่วยได้)

ถ้าตอบได้ครบ ค่อยใส่ `-- allow-destructive: <เหตุผล>`

---

## 5. หลักการเขียน test แบบนี้ (นำไปใช้ที่อื่นได้)

1. **เริ่มจาก threat model ไม่ใช่จากโค้ด:** เขียนรายการก่อนว่าอะไรพังได้ แล้วค่อยเขียน test ทีละข้อ
2. **Offline และ deterministic:** ไม่ต่อ network ไม่ขึ้นกับเวลา ได้ผลเหมือนเดิมทุกครั้ง
3. **ข้อความตอน fail ต้องบอกวิธีแก้:** ทุก `expect` ในชุดนี้มีข้อความที่บอกว่า "ต้องทำอะไรต่อ" ไม่ใช่แค่ "ผิด"
4. **Test the test:** test ด้านความปลอดภัยที่ไม่เคย fail เลย อาจหมายถึง test ที่ไม่ได้ตรวจอะไรจริง
   ตัวอย่างใน `migrations.test.ts`:

   ```ts
   it('the destructive check catches what it should (and not ON DELETE clauses)', () => {
     expect(hits('ALTER TABLE "bookings" DROP COLUMN "brief";')).toBe(1);   // ต้องจับได้
     expect(hits('... ON DELETE CASCADE;')).toBe(0);                          // ต้องไม่จับผิด
     expect(hits('-- DROP TABLE "users"; is only a comment')).toBe(0);       // comment ไม่นับ
   });
   ```

5. **ไม่พิมพ์ secret แม้ตอน test fail:** test ฝั่ง env เช็กแค่ผลลัพธ์ (เช่น `pooled: true`) ไม่เทียบค่า URL ตรงๆ
   เพราะถ้าเทียบตรงๆ ตอน fail vitest จะพิมพ์ค่าจริงออกมาให้เห็น
6. **อนุญาตได้ แต่ต้องตั้งใจ:** กฎที่ห้ามเด็ดขาด คนจะหาทางเลี่ยง กฎที่มีทางออก (เช่น `allow-destructive`)
   ทำให้คนเขียนเหตุผลไว้ให้คนอ่านทีหลัง

---

## 6. แบบฝึกหัด: ลองทำให้ด่านตรวจ fail

ทำบน branch ใหม่ที่ไม่มีงานค้าง (`git status` ต้องว่าง) จะได้ย้อนกลับง่าย ลองแล้วรัน `pnpm db:check` ทุกครั้ง

> ⚠️ `git restore <file>` จะ **ลบทุกการแก้ไขในไฟล์นั้นที่ยังไม่ commit** ไม่ใช่แค่ส่วนที่ทดลอง
> ก่อนทดลอง commit หรือ `git stash` งานจริงเก็บไว้ก่อนเสมอ

| # | ลองทำ | test ที่ควร fail | ย้อนกลับ |
|---|---|---|---|
| 1 | เพิ่ม `-- tweak` ท้าย `prisma/migrations/20261203000000_init/migration.sql` | checksum | `git restore prisma/migrations` |
| 2 | เพิ่ม `secretNote String?` ใน `model CommissionType` | schema ตรงกับ migrations | `git restore prisma/schema.prisma` |
| 3 | สร้างโฟลเดอร์ `prisma/migrations/20990101000000_test/` และใส่ `migration.sql` ที่มี `ALTER TABLE "bookings" DROP COLUMN "brief";` | checksum, destructive, schema | `rm -r prisma/migrations/20990101000000_test` |
| 4 | ในไฟล์ข้อ 3 เปลี่ยนเป็น `GRANT ALL ON "users" TO PUBLIC;` | permissions | เหมือนข้อ 3 |
| 5 | สร้างไฟล์ที่เรียก `db.$queryRawUnsafe(s)` แล้วรัน `git add` | SQL injection | ลบไฟล์ แล้ว `git rm --cached` |
| 6 | เพิ่ม `await db.commissionType.deleteMany();` ใน `prisma/seed.ts` | seed only upserts | `git restore prisma/seed.ts` |
| 7 | รัน `DATABASE_URL_UNPOOLED='postgresql://u:p@ep-example.neon.tech/db?sslmode=disable' pnpm exec tsx prisma/seed.ts` | seed หยุดก่อนต่อ DB และไม่พิมพ์รหัสผ่าน | ไม่ต้องย้อน |

**คำถามชวนคิด:**

- ข้อ 3 ถ้าใส่ `-- allow-destructive: ...` และใส่ checksum แล้ว จะยังมี test ไหน fail อยู่? เพราะอะไร?
- ทำไมข้อ 5 ต้อง `git add` ก่อน test ถึงจะเจอ? (ใบ้: test อ่านไฟล์จาก `git ls-files`)
- ถ้าจะเพิ่มกฎ "ห้ามสร้างตารางที่ไม่มี `createdAt`" จะเขียน test ไว้ที่ไหน และเขียนอย่างไร?

---

## 7. ข้อจำกัด (ด่านนี้ไม่ได้กันอะไรบ้าง)

ต้องรู้ว่าเครื่องมือ **ไม่ได้** ทำอะไร จะได้ไม่วางใจเกินไป:

- **ตรวจด้วย regex ไม่ได้ parse SQL จริง:** คำสั่งที่เขียนแปลกๆ (เช่นซ่อนใน `DO $$ ... $$` หรือ `EXECUTE format(...)`) อาจหลุดไปได้
  ด่านนี้ช่วยกันความพลาด ไม่ได้กันคนที่ตั้งใจหลบ **code review ยังจำเป็นเสมอ**
- **PGlite ไม่ใช่ Neon:** PGlite คือ Postgres จริงแต่ไม่มี extension และค่าตั้งของ Neon ครบทุกตัว migration ที่ผ่านใน PGlite จึงยังมีโอกาสล้มบน Neon ได้ ให้ลองกับ Neon branch ก่อน deploy
- **ไม่ได้กันคนที่รัน `prisma migrate deploy` หรือ `prisma db push` ตรงๆ:** ด่านอยู่ที่ script `pnpm db:*` เท่านั้น
- **ไม่ได้แทน backup:** ก่อนรัน migration ที่มีความเสี่ยง ให้สร้าง Neon branch ไว้ก่อน หรือดูว่า point-in-time restore ย้อนได้ถึงเมื่อไร
- **ไม่ได้สแกน secret ทุกชนิด:** เช็กเฉพาะ Postgres URL ส่วน key อื่น (AWS, cookie secret) ใช้ secret scanner ของ GitHub ช่วยได้

---

## 8. Security อื่นๆ ในโปรเจกต์ (สรุปสั้นๆ)

| เรื่อง | ทำอย่างไร | ไฟล์ |
|---|---|---|
| Secret บนเครื่อง | อยู่ใน `.env.local` (สร้างด้วย `neon env pull`) และถูก gitignore | `.gitignore` |
| Secret บน production | `pnpm exec wrangler secret put <NAME>` ไม่เก็บใน `wrangler.jsonc` | `wrangler.jsonc` |
| อ่าน env | `requireEnv()` throw ตอนเรียกใช้ ไม่ throw ตอน build | `src/server/env.ts` |
| โค้ดฝั่ง server | ใส่ `import 'server-only'` ถ้าเผลอ import จาก client จะ build ไม่ผ่าน | `src/server/db.ts`, `env.ts`, `storage.ts`, `auth.ts` |
| สลิปโอนเงิน | bucket แบบ private อ่านได้ผ่าน presigned URL อายุสั้นเท่านั้น | `src/server/storage.ts` |
| อัปโหลดสลิป | รับเฉพาะ JPG/PNG/WEBP ไม่เกิน 5 MB, ตรวจ `bookingId` ด้วย regex กัน path traversal และใช้ key ใหม่ทุกครั้งจะได้ไม่ทับของเก่า | `src/server/slip.ts` |
| ราคา | เก็บเป็นหน่วยสตางค์ (`Int`) ไม่ใช้ float จะได้ไม่มีปัญหาปัดเศษ | `src/lib/money.ts` |
| ส่ง booking ซ้ำ | `idempotencyKey` ที่ unique ทำให้กดส่งสองครั้งได้งานเดียว | `prisma/schema.prisma` |

---

## 9. CI และ GitHub ruleset: ด่านสุดท้ายก่อนเข้า `main`

`pnpm db:check` บนเครื่องเรากันได้ก็ต่อเมื่อเรา **รันมัน** ส่วน CI และ ruleset ทำให้กฎใช้กับ **ทุกคน ทุกครั้ง** โดยไม่ต้องพึ่งความจำ

### 9.1 CI (`.github/workflows/ci.yml`)

ทุก pull request และทุก push เข้า `main` จะรัน job แยกกันดังนี้:

| Check | ทำอะไร |
|---|---|
| `lint` | ESLint |
| `typecheck` | `next typegen && tsc --noEmit` |
| `test (unit)` | vitest project `unit` (logic) |
| `test (dom)` | vitest project `dom` (components) |
| `test (db)` | vitest project `db` (ด่านตรวจ database ทั้งหมดในคู่มือนี้) |
| `test (all projects listed)` | กันลืม: ถ้าเพิ่ม vitest project ใหม่แต่ไม่ได้ใส่ใน matrix ของ CI จะ fail |
| `build` | build สำหรับ Cloudflare Workers |

**ทำไมต้องแยก job:**

- เห็นทันทีว่าพังที่หัวข้อไหน
- แต่ละ job ตั้งเป็น required check ของตัวเองได้

**ทำไม CI ถึงไม่มี secret ของ database:** CI ไม่ต้องใช้ เพราะทุก test เป็น offline (drift check ใช้ PGlite)
ถ้า CI มี secret ก็จะมีโอกาสหลุดผ่าน PR ที่แก้ workflow ได้ ไม่มีเลยปลอดภัยที่สุด
นอกจากนี้ยังตั้ง `permissions: contents: read` ไว้ให้ token ของ CI อ่านโค้ดได้อย่างเดียว
(ข้อยกเว้นเดียว: job `deploy` ที่รันหลัง merge เข้า `main` ใช้ Cloudflare token จาก environment `production` ดู `docs/ci-cd.md`)

### 9.2 Ruleset "Protect main"

กฎถูกเก็บเป็นโค้ดไว้ที่ `.github/rulesets/protect-main.json` ส่วนใน GitHub ดูได้ที่ Settings → Rules → Rulesets → "Protect main"
ถ้าแก้ไฟล์นี้ ต้องอัปเดตใน GitHub ด้วย (คำสั่งอยู่ท้ายหัวข้อนี้)

| กฎ | ผล |
|---|---|
| Require a pull request before merging | push ตรงเข้า `main` ไม่ได้ ต้องผ่าน PR เท่านั้น |
| Require conversation resolution | ถ้ายังมี review comment ค้างอยู่ จะ merge ไม่ได้ |
| Require status checks to pass (ทั้ง 7 check ด้านบน จาก GitHub Actions เท่านั้น) | ต้องเขียวทุกหัวข้อถึงจะ merge ได้ |
| Require branches to be up to date | ต้องทดสอบกับ `main` ล่าสุดก่อน กันกรณีที่สอง PR ผ่านแยกกันแต่พังเมื่อรวมกัน |
| Merge ได้แค่แบบ squash หรือ merge commit | ไม่มี rebase merge, history ของ `main` อ่านง่ายและย้อนกลับได้ทีละ PR |
| Block force pushes | ห้าม rewrite history ของ `main` |
| Restrict deletions | ห้ามลบ branch `main` |
| Bypass list: ว่าง | กฎใช้กับทุกคน รวมถึง admin |

**ข้อสังเกต:**

- **Approvals = 0:** repo นี้มีคนทำคนเดียว และ GitHub ไม่ให้ approve PR ของตัวเอง
  ถ้าตั้งเป็น 1 จะ merge อะไรไม่ได้เลย ถ้ามีคนร่วมทีมเพิ่มเมื่อไร ให้เปลี่ยนเป็น 1
- **ผูก check ไว้กับ GitHub Actions (integration id 15368):** กันไม่ให้ใครใช้ token ส่ง status ชื่อ `test (db)` ปลอมๆ มาว่า "ผ่าน"
- **ถ้าเปลี่ยนชื่อ job ใน `ci.yml` ต้องแก้ ruleset ด้วย** ไม่อย่างนั้น PR จะรอ check ชื่อเก่าที่ไม่มีวันมา แล้วค้างไปตลอด
- **อัปเดต ruleset จากไฟล์:**
  `gh api -X PUT repos/prapat-psm/akimo-portfolio/rulesets/<id> --input .github/rulesets/protect-main.json`
- **กรณีฉุกเฉิน:** admin ปิด ruleset ชั่วคราวได้ (Enforcement → Disabled) แต่ทุกครั้งที่เปลี่ยนจะถูกบันทึกไว้ใน history ของ ruleset

### 9.3 ภาพรวมทั้งหมด

```
แก้โค้ด → pnpm test / pnpm db:check บนเครื่อง
       → push branch → เปิด PR
       → CI รัน 7 checks ───────► ruleset: ต้องผ่านทุกข้อ + resolve comment ครบ + up to date
       → merge เข้า main (ผ่าน PR เท่านั้น ห้าม force push ห้ามลบ)
       → CI รันซ้ำบน main แล้ว job deploy ขึ้น Cloudflare อัตโนมัติ (docs/ci-cd.md)
       → pnpm db:migrate (รัน db:check ซ้ำก่อนแตะ Neon)
```

**คำถามชวนคิด:** ทำไม `test (db)` ต้องรันทั้งใน CI และใน `pnpm db:migrate`? รันที่เดียวพอไหม?
(ใบ้: ถ้ามีคนรัน migrate จาก branch ที่ยังไม่ได้เปิด PR จะเกิดอะไรขึ้น?)
