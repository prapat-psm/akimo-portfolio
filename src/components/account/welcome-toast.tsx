'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { authClient } from '@/lib/auth-client';
import { WELCOME_PARAM } from '@/lib/welcome';
import { displayName } from './display-name';

const SHOW_MS = 4000;

/**
 * Shows "ยินดีต้อนรับ" once after sign-in. Login pages add `?welcome=1`; we show
 * the toast, then drop the flag from the URL so a refresh does not show it again.
 */
export function WelcomeToast() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { data } = authClient.useSession();
  const [open, setOpen] = useState(false);
  const flagged = params.get(WELCOME_PARAM) === '1';

  useEffect(() => {
    if (!flagged) return;
    const rest = new URLSearchParams(params);
    rest.delete(WELCOME_PARAM);
    router.replace(rest.size ? `${pathname}?${rest}` : pathname, { scroll: false });
    queueMicrotask(() => setOpen(true));
    const timer = setTimeout(() => setOpen(false), SHOW_MS);
    return () => clearTimeout(timer);
  }, [flagged, params, pathname, router]);

  if (!open) return null;
  const name = displayName(data?.user);
  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-6 z-50 mx-auto w-fit max-w-[90vw] rounded-full bg-ink px-5 py-3 text-sm text-surface shadow-lg"
    >
      ยินดีต้อนรับ{name ? ` คุณ${name}` : ''} 👋
      <button type="button" onClick={() => setOpen(false)} aria-label="ปิด" className="ml-3 opacity-70 hover:opacity-100">
        ✕
      </button>
    </div>
  );
}
