'use client';

import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/**
 * Cloudflare Turnstile widget. Rendered explicitly so it also works after client-side
 * navigation. It adds a hidden `cf-turnstile-response` input to the surrounding form;
 * the server action verifies that token (src/server/turnstile.ts).
 */
export function Turnstile({ siteKey, action }: { siteKey: string; action: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!ready || !ref.current || !window.turnstile) return;
    const id = window.turnstile.render(ref.current, { sitekey: siteKey, action, language: 'th' });
    return () => window.turnstile?.remove(id);
  }, [ready, siteKey, action]);

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        // onReady also fires on every mount when the script is already loaded.
        onReady={() => setReady(true)}
      />
      <div ref={ref} />
    </>
  );
}
