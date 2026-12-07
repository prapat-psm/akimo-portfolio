import { contentSchemas, parseContent, type ContentKey, type ContentOf } from '@/content/schemas';
import type { Db } from './db';

type ContentDb = Pick<Db, 'pageContent'>;

/** Page text for `key`. A missing or broken row gives the built-in defaults. */
export async function getContent<K extends ContentKey>(db: ContentDb, key: K): Promise<ContentOf<K>> {
  const row = await db.pageContent.findUnique({ where: { key }, select: { data: true } });
  return parseContent(key, row?.data);
}

export type SaveResult<K extends ContentKey> =
  | { ok: true; data: ContentOf<K> }
  | { ok: false; errors: string[] };

/** Validate and store page text. Never writes data that the public page could not read. */
export async function saveContent<K extends ContentKey>(
  db: ContentDb,
  key: K,
  input: unknown,
  editorId: string,
): Promise<SaveResult<K>> {
  const parsed = contentSchemas[key].safeParse(input);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map((i) => (i.path.length ? `${i.path.join('.')}: ` : '') + i.message) };
  }
  const data = parsed.data as ContentOf<K>;
  await db.pageContent.upsert({
    where: { key },
    create: { key, data, updatedById: editorId },
    update: { data, updatedById: editorId },
  });
  return { ok: true, data };
}

/** Links with a URL, in the saved order. The "primary" one is the main hire button. */
export async function getVisibleLinks(db: ContentDb) {
  const { items } = await getContent(db, 'links');
  return items.filter((l): l is typeof l & { href: string } => l.href !== null);
}

/** TOS version = when the TOS was last saved. Stored on each booking as proof of consent. */
export async function getTosVersion(db: ContentDb): Promise<string> {
  const row = await db.pageContent.findUnique({ where: { key: 'tos' }, select: { updatedAt: true } });
  return row ? row.updatedAt.toISOString() : 'default';
}
