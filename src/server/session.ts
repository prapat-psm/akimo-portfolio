import 'server-only';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { getAuth } from './auth';
import { getDb } from './db';
import { isAdmin, parseAdminEmails, syncUser, type AuthUser } from './users';

export type CurrentUser = Awaited<ReturnType<typeof syncUser>> & { auth: AuthUser; isAdmin: boolean };

/**
 * The signed-in user (synced into our `users` table), or null. Cached per request.
 * This is the real security check: every admin page AND every server action calls it.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const { data } = await getAuth().getSession();
  if (!data?.user) return null;
  const auth: AuthUser = {
    id: data.user.id,
    email: data.user.email,
    emailVerified: data.user.emailVerified,
    name: data.user.name,
  };
  const user = await syncUser(getDb(), auth, parseAdminEmails(process.env.ADMIN_EMAILS));
  return { ...user, auth, isAdmin: isAdmin(user, auth) };
});

/** Signed-in user or a redirect to /login (back to `next` afterwards). */
export async function requireUser(next = '/account'): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** Admin (Akimo or staff) or 404, so the admin area does not even admit it exists. */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/admin');
  if (!user.isAdmin) notFound();
  return user;
}
