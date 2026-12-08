import Link from 'next/link';
import { NavLink } from './nav-link';
import { AccountLink } from './account/account-link';

const nav = [
  { href: '/gallery', label: 'ผลงาน' },
  { href: '/commission', label: 'ราคา' },
  { href: '/tos', label: 'เงื่อนไข' },
  { href: '/links', label: 'ลิงก์' },
] as const;

export function SiteHeader() {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-dotted border-peach-soft px-5 py-4 sm:px-10">
      <Link href="/" className="font-display text-2xl font-medium tracking-wide">
        Akimo
      </Link>
      <nav aria-label="เมนูหลัก" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        {nav.map((item) => (
          <NavLink
            key={item.href}
            href={item.href}
            className="border-b-2 border-transparent pb-0.5 hover:text-peach-ink"
            activeClassName="border-peach-ink! font-medium text-peach-ink"
          >
            {item.label}
          </NavLink>
        ))}
        <AccountLink />
        <Link
          href="/commission/book"
          className="inline-flex items-center rounded-full bg-peach px-4 py-1.5 font-display font-medium text-ink transition-colors hover:bg-peach-soft"
        >
          จ้างงาน
        </Link>
      </nav>
    </header>
  );
}
