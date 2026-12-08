'use client';

import Link from 'next/link';
import { authClient } from '@/lib/auth-client';
import { displayName } from './display-name';

/** Header link: "เข้าสู่ระบบ" for guests, the person's first name once signed in. */
export function AccountLink() {
  const { data, isPending } = authClient.useSession();
  if (isPending) return <span className="text-ink-muted">บัญชี</span>;
  if (!data?.user) {
    return (
      <Link href="/login" className="hover:text-peach-ink">
        เข้าสู่ระบบ
      </Link>
    );
  }
  return (
    <Link href="/account" className="flex items-center gap-2 hover:text-peach-ink" title={data.user.email}>
      <span aria-hidden className="grid size-6 place-items-center rounded-full bg-peach-soft text-xs font-medium">
        {displayName(data.user).slice(0, 1).toUpperCase()}
      </span>
      {displayName(data.user)}
    </Link>
  );
}
