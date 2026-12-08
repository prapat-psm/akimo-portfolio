import type { NextConfig } from 'next';
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';

const nextConfig: NextConfig = {
  // cacheComponents / partialPrefetching are off on purpose: on the Workers runtime
  // (OpenNext 1.20) the prerendered page hung with a 500 in `wrangler dev`.
  // Phase 1 pages are static either way. Re-test before turning them on.

  // Gallery images are pre-resized web copies in public/gallery, served as static
  // assets. This skips Cloudflare Images, which needs extra setup.
  images: { unoptimized: true },
  // Turbopack loads Prisma's query compiler WASM through a dynamic path, so file tracing
  // conservatively pulls in the whole project (CLI engines for every database, PGlite, ...).
  // None of it runs in the Worker; without this the upload is ~19 MB gzip (free plan max: 3 MB).
  // Next matches these globs ANYWHERE in a path: a bare 'prisma/**' also dropped
  // node_modules/@prisma/client and the live site crashed. Keep every entry specific.
  outputFileTracingExcludes: {
    '*': [
      '**/node_modules/prisma/**',
      '**/node_modules/@prisma/engines/**',
      '**/node_modules/@prisma/studio-core/**',
      '**/node_modules/@electric-sql/**',
      '**/node_modules/typescript/**',
      '**/node_modules/wrangler/**',
      '**/node_modules/esbuild/**',
      '**/node_modules/@esbuild/**',
      '**/node_modules/miniflare/**',
      '**/node_modules/workerd/**',
      '**/node_modules/@cloudflare/workerd-*/**',
      '**/node_modules/vitest/**',
      '**/node_modules/@vitest/**',
      '**/node_modules/jsdom/**',
      '**/node_modules/eslint*/**',
      '**/next/dist/compiled/@vercel/og/**', // OG image rendering: not used
      '**/next/dist/compiled/@mswjs/**',
      'src/generated/prisma-node/**',
      '.git/**',
    ],
  },
  // Security headers for every response. The CSP only sets rules that cannot break
  // Next's inline scripts or Turnstile: no framing (clickjacking), no plugins, forms
  // and <base> stay on our origin. A full script CSP needs per-request nonces (proxy.ts).
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
        ],
      },
    ];
  },
  // Admin gallery uploads go through a server action (3 MB image + form fields).
  experimental: { serverActions: { bodySizeLimit: '4mb' } },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;

// Lets `next dev` read Cloudflare bindings (none yet in phase 1).
initOpenNextCloudflareForDev();
