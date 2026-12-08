/** First word of the auth name ("Somchai Jaidee" → "Somchai"), else the email's local part. */
export function displayName(user: { name?: string | null; email?: string | null } | null | undefined): string {
  const first = user?.name?.trim().split(/\s+/)[0];
  if (first) return first;
  return user?.email?.split('@')[0] ?? '';
}
