# CI/CD: จาก PR ถึงเว็บจริง (คู่มือสอน)

> สรุปสั้น: **CI** = ตรวจโค้ดทุก PR (lint, typecheck, test, build)
> **CD** = พอ merge เข้า `main` แล้วทุก check ผ่าน ระบบ deploy ขึ้น Cloudflare Workers ให้เอง
> ไฟล์เดียวที่ควบคุมทั้งหมดคือ `.github/workflows/ci.yml`

---

## 1. ทำไมเว็บไม่อัปเดตหลัง merge

ก่อนหน้านี้ repo มีแค่ **CI** ไม่มี **CD**

- merge เข้า `main` → GitHub รัน check แล้วก็จบแค่นั้น
- เว็บจริงจะเปลี่ยนก็ต่อเมื่อมีคนรัน `pnpm run deploy` จากเครื่องตัวเอง
- ถ้าลืมรัน เว็บก็ค้างอยู่ที่เวอร์ชันล่าสุดที่เคย deploy ด้วยมือ

ตอนนี้เพิ่ม job `deploy` แล้ว ทุกครั้งที่ merge เข้า `main` จะ deploy ให้อัตโนมัติ

---

## 2. ภาพรวม pipeline

```
branch → เปิด PR
   │
   ▼  CI (ทุก PR)                         ← ไม่มี secret ใดๆ
   ├─ lint
   ├─ typecheck
   ├─ test (unit) / test (dom) / test (db)
   ├─ test (all projects listed)
   └─ build  (opennextjs-cloudflare build)
   │
   ▼  ruleset "Protect main": ต้องเขียวครบ 7 ข้อถึงกด merge ได้
   │
merge เข้า main  (= push to main)
   │
   ▼  CI รันซ้ำบน main (โค้ดที่รวมแล้วจริง)
   │
   ▼  CD: deploy   ← รันเฉพาะ push เข้า main และ needs ทุก job ผ่าน
   ├─ pnpm run deploy  (build + wrangler deploy)
   └─ smoke test: / และ /links ต้องได้ 200
   │
   ▼
https://akimo-portfolio.akimo-art.workers.dev
```

---

## 3. CI: แต่ละ check ทำอะไร

ทุก job ใช้ขั้นตอน setup เหมือนกัน:

```yaml
steps:
  - uses: actions/checkout@v4          # ดึงโค้ด
  - uses: pnpm/action-setup@v4         # ติดตั้ง pnpm ตาม "packageManager" ใน package.json
  - uses: actions/setup-node@v4
    with:
      node-version: 22
      cache: pnpm                      # cache ทำให้ install เร็วขึ้น
  - run: pnpm install --frozen-lockfile  # ห้ามแก้ lockfile: ได้ dependency ตรงกับเครื่องเรา
```

แล้วแต่ละ job ต่างกันแค่คำสั่งสุดท้าย:

| Job | คำสั่ง | จับอะไรได้ |
|---|---|---|
| `lint` | `pnpm lint` (ESLint + `eslint-config-next`) | โค้ดผิดกฎ React/Next เช่น hooks ผิดที่, import ไม่ได้ใช้ |
| `typecheck` | `pnpm typecheck` = `next typegen && tsc --noEmit` | type ผิด, props ผิด, route params ผิด |
| `test (unit)` | `vitest run --project unit` | logic ล้วน |
| `test (dom)` | `vitest run --project dom` | component ด้วย Testing Library |
| `test (db)` | `vitest run --project db` | ด่านตรวจ database (ดู `docs/security-and-testing.md`) |
| `test (all projects listed)` | grep ชื่อ project ใน `vitest.config.mts` | กันลืมเพิ่ม project ใหม่เข้า matrix |
| `build` | `opennextjs-cloudflare build` | build พังบน Workers runtime |

**`lint` กับ `eslint` คืออันเดียวกัน**: `pnpm lint` เรียก `eslint` (ดู `"lint": "eslint"` ใน `package.json`)

**ลองรันบนเครื่องก่อน push** (เร็วกว่ารอ CI):

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm exec opennextjs-cloudflare build
```

### ทำไม test แยกเป็น matrix

```yaml
test:
  name: test (${{ matrix.project }})
  strategy:
    fail-fast: false        # project หนึ่งพัง อีกอันยังรันต่อ เห็นปัญหาครบในรอบเดียว
    matrix:
      project: [unit, dom, db]
```

GitHub สร้าง 3 job จาก matrix นี้ แต่ละอันเป็น required check ของตัวเอง

---

## 4. CD: job `deploy`

```yaml
deploy:
  if: github.event_name == 'push' && github.ref == 'refs/heads/main'
  needs: [lint, typecheck, test, test-coverage-of-projects, build]
  environment:
    name: production
    url: https://akimo-portfolio.akimo-art.workers.dev
  concurrency:
    group: deploy-production
    cancel-in-progress: false
  steps:
    # ...setup เหมือน CI...
    - run: pnpm run deploy
      env:
        CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
        CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
    - name: Smoke test the live site   # curl / และ /links ต้องได้ 200
```

อ่านทีละบรรทัด:

| ส่วน | ความหมาย |
|---|---|
| `if: ... push ... main` | PR ไม่มีทาง deploy ได้ รันเฉพาะหลัง merge |
| `needs: [...]` | รอทุก check ผ่านก่อน ถ้ามีอันไหนแดง deploy จะถูก skip |
| `environment: production` | secret อยู่ใน environment นี้ และตั้งให้ใช้ได้เฉพาะ branch `main` |
| `concurrency` + `cancel-in-progress: false` | merge 2 ครั้งติดกัน deploy จะต่อคิว ไม่ตัดกลางทาง |
| `pnpm run deploy` | คำสั่งเดียวกับที่เคยรันบนเครื่อง (ไม่ใช่ `pnpm deploy` ซึ่งเป็นคำสั่ง built-in ของ pnpm) |
| `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` | wrangler อ่าน 2 ตัวนี้แทนการ `wrangler login` |
| Smoke test | deploy สำเร็จไม่ได้แปลว่าเว็บใช้ได้ เช็กว่าหน้าเปิดได้จริง |

### Secret อยู่ตรงไหน (สำคัญ)

มี secret 2 กลุ่ม แยกกันชัดเจน:

| Secret | เก็บที่ | ใครใช้ |
|---|---|---|
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | GitHub → environment `production` | GitHub Actions ตอน deploy |
| `DATABASE_URL`, `NEON_AUTH_*`, `AWS_*` | Cloudflare Worker (`wrangler secret put`) | ตัวเว็บตอนรันจริง |

- CI **ไม่เคยเห็น** connection string ของ Neon เลย
- `wrangler deploy` ไม่ลบ secret เดิมของ Worker ตั้งครั้งเดียวใช้ได้ตลอด
- ทำไมใช้ environment แทน repository secret: repository secret ถูกส่งให้ workflow ของ PR ได้ ถ้ามีคนแก้ `ci.yml` ใน PR ให้พิมพ์ token ออกมา token จะหลุด
  environment ที่จำกัดให้ใช้ได้เฉพาะ `main` จะไม่ปล่อย secret ให้ branch อื่นเลย

---

## 5. ตั้งค่าครั้งเดียว (ต้องทำเองใน browser)

### 5.1 สร้าง Cloudflare API token

1. เปิด https://dash.cloudflare.com/profile/api-tokens → **Create Token**
2. เลือก template **Edit Cloudflare Workers** → Use template
3. Account Resources: เลือก account ของ Akimo / Zone Resources: All zones (หรือไม่ต้องมีถ้าไม่มี domain)
4. Continue → Create Token → **copy token** (เห็นได้ครั้งเดียว)

### 5.2 หา Account ID

Cloudflare dashboard → Workers & Pages → ด้านขวามี **Account ID** → copy

### 5.3 ใส่ secret ใน GitHub environment

1. repo → **Settings → Environments → New environment** ชื่อ `production`
2. **Deployment branches and tags** → Selected branches and tags → Add rule → `main`
3. **Environment secrets** → Add secret 2 ตัว:
   - `CLOUDFLARE_API_TOKEN` = token จาก 5.1
   - `CLOUDFLARE_ACCOUNT_ID` = id จาก 5.2

หรือใช้ `gh` บนเครื่อง (environment ต้องมีอยู่แล้ว):

```bash
gh secret set CLOUDFLARE_API_TOKEN  --env production   # วาง token แล้ว Enter
gh secret set CLOUDFLARE_ACCOUNT_ID --env production
```

### 5.4 เช็กว่า Worker มี runtime secret ครบ

```bash
pnpm exec wrangler secret list
```

ต้องเห็นทุกชื่อใน `.dev.vars.example` ถ้าขาดตัวไหน:

```bash
pnpm exec wrangler secret put DATABASE_URL
```

---

## 6. วิธีดูว่า deploy ทำงาน

1. merge PR เข้า `main`
2. repo → **Actions** → workflow "CI" ของ commit นั้น → จะเห็น 7 check แล้วตามด้วย `deploy`
3. หน้า repo ด้านขวามี **Deployments → production** ลิงก์ไปเว็บจริง
4. ถ้า `deploy` แดง: เปิด log ดูขั้นที่พัง
   - `Authentication error` → token ผิด / หมดอายุ / ไม่ได้อยู่ใน environment `production`
   - smoke test ได้ 500 → ส่วนใหญ่ runtime secret ขาด ดู 5.4 และ `pnpm exec wrangler tail`

### Rollback

ถ้าเวอร์ชันใหม่พัง:

```bash
pnpm exec wrangler deployments list   # ดูเวอร์ชันก่อนหน้า
pnpm exec wrangler rollback           # ย้อนไปเวอร์ชันก่อนหน้าทันที
```

แล้วค่อยแก้โค้ดผ่าน PR ตามปกติ (merge ครั้งถัดไปจะ deploy ทับเอง)

---

## 7. สิ่งที่ pipeline นี้ยังไม่ทำ (ตั้งใจ)

- **DB migration ยังรันด้วยมือ** (`pnpm db:migrate` บนเครื่อง) เพราะต้องใช้ `DATABASE_URL` ใน CI
  ถ้าจะทำอัตโนมัติ: เพิ่ม step `pnpm db:migrate` ก่อน deploy และใส่ `DATABASE_URL_UNPOOLED` ใน environment `production`
  ลำดับต้องเป็น **migrate ก่อน deploy** และ migration ต้องเข้ากันได้กับโค้ดเวอร์ชันเก่า (expand → contract)
- **ไม่มี preview deploy ต่อ PR** ทำได้ด้วย `wrangler versions upload` (ไม่กระทบ production) ไว้ทำทีหลัง
- `build` ใน CI กับใน `deploy` build ซ้ำ 2 รอบ แลกกับความง่าย (ไม่ต้องส่ง artifact ข้าม job)

---

## 8. แบบฝึกหัด

1. เปิด PR ที่ทำให้ `pnpm lint` fail (เช่นประกาศตัวแปรไม่ใช้) → ดูว่า merge ไม่ได้
2. แก้ข้อความใน `src/content/links.ts` → merge → ดูใน Actions ว่า `deploy` รันเองแล้วเว็บเปลี่ยน
3. ลองเปลี่ยน `if:` ของ `deploy` ใน PR ให้รันบน `pull_request` → ดูว่า job fail เพราะ environment ไม่ยอมให้ branch อื่นใช้ secret

**คำถามชวนคิด:** ทำไม `deploy` ต้อง `needs` ทุก check ทั้งที่ ruleset บังคับให้ PR ผ่านทุก check แล้ว?
(ใบ้: CI บน `main` ทดสอบโค้ดที่ "รวมแล้ว" ซึ่งอาจต่างจากโค้ดใน PR และถ้าวันหนึ่ง ruleset ถูกปิดชั่วคราวล่ะ?)
