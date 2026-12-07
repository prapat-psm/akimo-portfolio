import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');

function files(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(join(process.cwd(), dir), { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) {
      if (e.name !== 'generated') files(p, out);
    } else if (/\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

const SECRET_TOUCHING = /process\.env|@\/generated\/prisma|@prisma\/adapter-neon|@neon\/auth\/next\/server|files-sdk/;

describe('server-only boundary', () => {
  const serverFiles = files('src/server').filter((f) => !f.endsWith('.test.ts'));

  it.each(serverFiles.filter((f) => SECRET_TOUCHING.test(read(f))))(
    '%s (reads secrets or opens a DB/storage client) imports server-only',
    (f) => {
      expect(read(f)).toMatch(/^import 'server-only';/m);
    },
  );

  it('no client component imports server code', () => {
    const clientFiles = files('src').filter((f) => /^['"]use client['"]/m.test(read(f)));
    for (const f of clientFiles) expect(read(f), f).not.toMatch(/from ['"]@\/server\//);
  });
});

describe('secrets stay out of git', () => {
  const gitignore = read('.gitignore');
  it.each(['.env*', '.dev.vars*', '.neon'])('.gitignore covers %s', (entry) => {
    expect(gitignore.split('\n').map((l) => l.trim())).toContain(entry);
  });

  it('.dev.vars.example has names only, no values', () => {
    const lines = read('.dev.vars.example').split('\n').filter((l) => l && !l.startsWith('#'));
    for (const l of lines) expect(l, l).toMatch(/^[A-Z0-9_]+=$/);
  });
});

describe('schema rules', () => {
  const schema = read('prisma/schema.prisma');
  it('money is integer minor units, never Float/Decimal', () => {
    expect(schema).not.toMatch(/Minor\s+(Float|Decimal)/);
    expect(schema).not.toMatch(/\b(price|amount|total)\w*\s+(Float|Decimal)\b/i);
  });
  it('bookings are idempotent and payments cannot be orphaned', () => {
    expect(schema).toMatch(/idempotencyKey\s+String\s+@unique/);
    expect(schema).toMatch(/booking\s+Booking\s+@relation\(fields: \[bookingId\], references: \[id\], onDelete: Cascade\)/);
  });
});
