# Akimo Portfolio

Portfolio and commission site for the artist Akimo. Phase 1 is a static portfolio (no database, no login), hosted for free on Cloudflare Workers via [OpenNext](https://opennext.js.org/cloudflare).

Architecture and phase 2 (booking system) plan: https://claude.ai/artifact/SmNzsax5DgnR9bwAvquSSS

## Stack

- Next.js 16 (App Router), React 19, Tailwind CSS 4
- vitest 5 + Testing Library (`unit` project on node, `dom` project on jsdom)
- `@opennextjs/cloudflare` + wrangler for Cloudflare Workers

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Next.js dev server |
| `pnpm test` | Run all vitest tests once |
| `pnpm lint` / `pnpm typecheck` | ESLint / TypeScript |
| `pnpm preview` | Build for Workers and run it locally with wrangler |
| `pnpm run deploy` (not `pnpm deploy`, a built-in pnpm command) | Build and deploy to Cloudflare (run `pnpm exec wrangler login` first) |

## Editing content

Everything Akimo changes lives in `src/content/`:

- `commissions.ts`: prices (THB, and USD once Akimo sets them) and terms
- `gallery.ts`: artworks. Put a resized web copy (about 1200px long side, `.webp`) in `public/gallery/` and add an entry
- `links.ts`: VGen, X, waiting list, Facebook (hidden until it has a URL)

## Notes

- Every route must stay static (`dynamic = 'error'` in the root layout). This keeps each request well inside the Workers free plan's 10 ms CPU limit.
- `cacheComponents` is off: with it on, the prerendered page hung with a 500 under `wrangler dev` (OpenNext 1.20.16). Re-test before enabling it.
- Images are `unoptimized` and served as static assets, so no Cloudflare Images or R2 setup is needed.

## Phase 2: Neon backend

`neon.ts` declares the Neon services: Postgres, Neon Auth (managed Better Auth) and a private `uploads` bucket for payment slips.

```bash
neon login                 # once
neon deploy                # provisions neon.ts, writes env vars to .env.local
openssl rand -base64 32    # put it in .env.local as NEON_AUTH_COOKIE_SECRET
pnpm db:migrate         # apply prisma/migrations (direct URL)
pnpm db:seed            # price list + settings row
pnpm neon:smoke         # checks Postgres, storage and Auth end to end
```

- Prisma 7 with `@prisma/adapter-neon` (WebSocket driver, `runtime = "workerd"`): Workers cannot open TCP sockets. One client per request (`src/server/db.ts`).
- Safety: `pnpm db:check` (also part of `pnpm test`) runs before every `pnpm db:migrate` and `pnpm db:seed`. It blocks data-losing SQL in migrations (DROP, TRUNCATE, DELETE/UPDATE without WHERE, type changes) unless the file has a `-- safe-destructive: <why>` line, checks that `schema.prisma` matches the migrations (in-memory PGlite, never a real DB), refuses a pooled URL for migrations, validates seed data, and checks the `server-only` and secret rules.
- Schema: `prisma/schema.prisma`. Change it, then `pnpm db:migrate:dev --name <change>`.
- Workers secrets: copy `.dev.vars.example` to `.dev.vars` for `pnpm preview`, and `pnpm exec wrangler secret put <NAME>` for production.
- `/api/auth/[...path]` is the only dynamic route; pages stay static.
