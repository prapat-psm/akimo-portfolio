import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Kanit, Noto_Sans_Thai } from 'next/font/google';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { WelcomeToast } from '@/components/account/welcome-toast';
import { getVisibleLinks } from '@/server/content';
import { getDb } from '@/server/db';
import './globals.css';

// Page text, prices and the gallery come from the database (editable in /admin),
// so every page renders per request. `next build` never touches the database.
export const dynamic = 'force-dynamic';

const kanit = Kanit({
  variable: '--font-kanit',
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600'],
});

const notoThai = Noto_Sans_Thai({
  variable: '--font-noto-thai',
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600'],
});

export const metadata: Metadata = {
  title: { default: 'Akimo Commission', template: '%s · Akimo Commission' },
  description: 'ผลงาน ราคา และช่องทางจ้างงานวาดของ Akimo',
};

export default async function RootLayout({ children }: LayoutProps<'/'>) {
  const links = await getVisibleLinks(getDb());
  return (
    <html lang="th" className={`${kanit.variable} ${notoThai.variable} antialiased`}>
      <body className="min-h-dvh px-4 py-6 sm:py-10">
        <div className="mx-auto flex max-w-4xl flex-col overflow-hidden rounded-3xl border border-peach-soft/60 bg-surface">
          <SiteHeader />
          <main className="flex-1 px-5 py-10 sm:px-10">{children}</main>
          <SiteFooter links={links} />
        </div>
        <Suspense>
          <WelcomeToast />
        </Suspense>
      </body>
    </html>
  );
}
