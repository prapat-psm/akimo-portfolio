import 'server-only';
import type { ContentKey } from '@/content/schemas';
import { getPublishedArtworks } from './artworks';
import { getCommissionTypes, isCommissionOpen } from './commissions';
import { getContent, getVisibleLinks } from './content';
import { getDb } from './db';
import { memo } from './memo';

/** How long public pages may show slightly old text/prices on other isolates after an admin edit. */
export const PUBLIC_TTL_MS = 60_000;

/**
 * Cached reads for PUBLIC pages only (home, gallery, prices, TOS, privacy, links, footer).
 * A full hit never opens a database connection. Admin pages, the booking form and every
 * server action keep reading the database directly, so decisions (open/closed, prices
 * on a booking) are always made on fresh data.
 */
export const publicData = {
  content: <K extends ContentKey>(key: K) => memo(`content:${key}`, PUBLIC_TTL_MS, () => getContent(getDb(), key)),
  links: () => memo('links', PUBLIC_TTL_MS, () => getVisibleLinks(getDb())),
  commissionTypes: () => memo('commissionTypes', PUBLIC_TTL_MS, () => getCommissionTypes(getDb())),
  commissionOpen: () => memo('commissionOpen', PUBLIC_TTL_MS, () => isCommissionOpen(getDb())),
  artworks: (take?: number) => memo(`artworks:${take ?? 'all'}`, PUBLIC_TTL_MS, () => getPublishedArtworks(getDb(), take)),
};
