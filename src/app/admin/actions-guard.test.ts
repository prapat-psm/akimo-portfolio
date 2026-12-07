/**
 * Server actions are public POST endpoints. This test reads the source and fails if any
 * exported admin action does not call requireAdmin() before doing anything else.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = readFileSync(join(__dirname, 'actions.ts'), 'utf8');
const actions = [...source.matchAll(/export async function (\w+)\([^)]*\)[^{]*\{\n([^\n]*)/g)].map((m) => ({
  name: m[1],
  firstLine: m[2].trim(),
}));

describe('admin server actions', () => {
  it('finds the actions', () => {
    expect(actions.length).toBeGreaterThanOrEqual(8);
  });

  it.each(actions)('$name starts with requireAdmin()', ({ firstLine }) => {
    expect(firstLine).toMatch(/^(const \w+ = )?await requireAdmin\(\);$/);
  });
});
