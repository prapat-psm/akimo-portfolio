import { describe, expect, it, vi } from 'vitest';
import { isAdmin, needsProfile, parseAdminEmails, splitName, syncUser, type AuthUser } from './users';

const auth = (over: Partial<AuthUser> = {}): AuthUser => ({
  id: 'auth-1',
  email: 'Akimo@Example.com',
  emailVerified: true,
  name: 'Akimo Art',
  ...over,
});

function fakeDb(byAuth: unknown = null, byEmail: unknown = null) {
  const findUnique = vi.fn(async ({ where }: { where: { authUserId?: string; email?: string } }) =>
    where.authUserId ? byAuth : byEmail,
  );
  return {
    user: {
      findUnique,
      create: vi.fn(async ({ data }) => ({ id: 'u1', ...data })),
      update: vi.fn(async ({ data }) => ({ id: 'u1', ...data })),
    },
  } as unknown as Parameters<typeof syncUser>[0] & { user: Record<string, ReturnType<typeof vi.fn>> };
}

describe('splitName / parseAdminEmails / needsProfile', () => {
  it('splits first and last name', () => {
    expect(splitName('  Somchai   Jai Dee ')).toEqual({ firstName: 'Somchai', lastName: 'Jai Dee' });
    expect(splitName('Akimo')).toEqual({ firstName: 'Akimo', lastName: '' });
  });

  it('parses ADMIN_EMAILS case-insensitively', () => {
    expect(parseAdminEmails(' A@x.com,b@Y.com ,, ')).toEqual(new Set(['a@x.com', 'b@y.com']));
    expect(parseAdminEmails(undefined).size).toBe(0);
  });

  it('asks for a profile when a name is missing', () => {
    expect(needsProfile({ firstName: 'A', lastName: '' })).toBe(true);
    expect(needsProfile({ firstName: 'A', lastName: 'B' })).toBe(false);
  });
});

describe('syncUser', () => {
  const owners = new Set(['akimo@example.com']);

  it('creates a client row with a lower-case email on first login', async () => {
    const db = fakeDb();
    await syncUser(db, auth({ email: 'New@User.com' }), owners);
    expect(db.user.create).toHaveBeenCalledWith({
      data: { authUserId: 'auth-1', email: 'new@user.com', firstName: 'Akimo', lastName: 'Art', role: 'CLIENT' },
    });
  });

  it('makes a verified owner ADMIN', async () => {
    const db = fakeDb();
    const user = await syncUser(db, auth(), owners);
    expect(user.role).toBe('ADMIN');
  });

  it('never makes an UNVERIFIED owner email an admin', async () => {
    const db = fakeDb();
    const user = await syncUser(db, auth({ emailVerified: false }), owners);
    expect(user.role).toBe('CLIENT');
  });

  it('promotes an existing row when the owner logs in again', async () => {
    const db = fakeDb({ id: 'u1', email: 'akimo@example.com', role: 'CLIENT' });
    await syncUser(db, auth(), owners);
    expect(db.user.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { role: 'ADMIN' } });
  });

  it('does not write when nothing changed', async () => {
    const db = fakeDb({ id: 'u1', email: 'akimo@example.com', role: 'ADMIN' });
    await syncUser(db, auth(), owners);
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it('refuses to link a row by an unverified email (account takeover)', async () => {
    const db = fakeDb(null, { id: 'victim', email: 'akimo@example.com', role: 'ADMIN' });
    await expect(syncUser(db, auth({ id: 'attacker', emailVerified: false }), owners)).rejects.toThrow('EMAIL_NOT_VERIFIED');
    expect(db.user.update).not.toHaveBeenCalled();
  });
});

describe('isAdmin', () => {
  it('needs the ADMIN role AND a verified email', () => {
    expect(isAdmin({ role: 'ADMIN' }, { emailVerified: true })).toBe(true);
    expect(isAdmin({ role: 'ADMIN' }, { emailVerified: false })).toBe(false);
    expect(isAdmin({ role: 'CLIENT' }, { emailVerified: true })).toBe(false);
  });
});
