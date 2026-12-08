'use client';

import { useState } from 'react';
import { ui } from '@/components/ui';
import { authClient } from '@/lib/auth-client';
import { oauthCallbackPath } from '@/lib/welcome';
import { authErrorMessage } from './auth-error';

/** "Continue with Google": the same button signs in and signs up (Google decides which). */
export function GoogleButton({ next, label = 'ดำเนินการต่อด้วย Google' }: { next: string; label?: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onClick() {
    setError(null);
    setPending(true);
    try {
      const { error } = await authClient.signIn.social({ provider: 'google', callbackURL: oauthCallbackPath(next) });
      if (error) setError(authErrorMessage(error, 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ'));
    } catch (err) {
      setError(authErrorMessage(err, 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ'));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={onClick} disabled={pending} className={`${ui.buttonGhost} w-full`}>
        {pending ? 'กำลังไปที่ Google…' : label}
      </button>
      {error && <p role="alert" className={ui.error}>{error}</p>}
    </div>
  );
}
