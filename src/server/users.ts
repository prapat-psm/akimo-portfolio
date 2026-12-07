import type { Db } from './db';
import type { User } from '@/generated/prisma/client';

/** The Neon Auth user, as the session gives it. */
export type AuthUser = { id: string; email: string; emailVerified: boolean; name: string };

type UserDb = Pick<Db, 'user'>;

/** "Somchai Jaidee" → ["Somchai", "Jaidee"]. One word → last name is empty (asked later). */
export function splitName(name: string): { firstName: string; lastName: string } {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return { firstName: parts[0] ?? '', lastName: parts.slice(1).join(' ') };
}

/** ADMIN_EMAILS="a@x.com, b@y.com" → set of lower-case emails. */
export function parseAdminEmails(raw: string | undefined): Set<string> {
  return new Set(
    (raw ?? '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

/** Owners in ADMIN_EMAILS are always admin, but only once Neon Auth has verified the email. */
export function isOwner(auth: AuthUser, owners: Set<string>): boolean {
  return auth.emailVerified && owners.has(auth.email.toLowerCase());
}

/**
 * Make sure the signed-in Neon Auth user has a row in our `users` table, and return it.
 * - First visit: creates the row, name split from the auth profile.
 * - Owners (ADMIN_EMAILS, verified) are promoted to ADMIN on every visit.
 * - Another auth account with the same email (e.g. signed up twice) is linked only when
 *   the email is verified, so nobody can take over a row by typing someone else's email.
 */
export async function syncUser(db: UserDb, auth: AuthUser, owners: Set<string>): Promise<User> {
  const email = auth.email.toLowerCase();
  const owner = isOwner(auth, owners);

  const existing = await db.user.findUnique({ where: { authUserId: auth.id } });
  if (existing) {
    const patch: { email?: string; role?: 'ADMIN' } = {};
    if (existing.email !== email && auth.emailVerified) patch.email = email;
    if (owner && existing.role !== 'ADMIN') patch.role = 'ADMIN';
    return Object.keys(patch).length ? db.user.update({ where: { id: existing.id }, data: patch }) : existing;
  }

  const sameEmail = await db.user.findUnique({ where: { email } });
  if (sameEmail) {
    if (!auth.emailVerified) throw new Error('EMAIL_NOT_VERIFIED');
    return db.user.update({
      where: { id: sameEmail.id },
      data: { authUserId: auth.id, ...(owner ? { role: 'ADMIN' as const } : {}) },
    });
  }

  const { firstName, lastName } = splitName(auth.name || email.split('@')[0]);
  return db.user.create({
    data: { authUserId: auth.id, email, firstName, lastName, role: owner ? 'ADMIN' : 'CLIENT' },
  });
}

/** Admin = ADMIN role in our table AND a verified email in Neon Auth. */
export function isAdmin(user: Pick<User, 'role'>, auth: Pick<AuthUser, 'emailVerified'>): boolean {
  return user.role === 'ADMIN' && auth.emailVerified;
}

/** Profile is complete when both names are set (Google or one-word names may leave lastName empty). */
export function needsProfile(user: Pick<User, 'firstName' | 'lastName'>): boolean {
  return !user.firstName.trim() || !user.lastName.trim();
}
