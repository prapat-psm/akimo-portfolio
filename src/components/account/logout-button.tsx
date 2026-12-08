'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Spinner } from '@/components/submit-button';
import { ui } from '@/components/ui';
import { authClient } from '@/lib/auth-client';

/**
 * Signs out in the browser: Neon Auth revokes the session and our /api/auth proxy
 * clears the cookies, and the client session store (header name) resets too.
 * A server action alone would leave the header showing the old name.
 */
export function LogoutButton({ className = ui.buttonGhost }: { className?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function onClick() {
    setPending(true);
    try {
      await authClient.signOut();
    } finally {
      router.replace('/');
      router.refresh();
    }
  }

  return (
    <button type="button" onClick={onClick} disabled={pending} aria-busy={pending} className={className}>
      {pending && <Spinner />}
      {pending ? 'กำลังออกจากระบบ…' : 'ออกจากระบบ'}
    </button>
  );
}
