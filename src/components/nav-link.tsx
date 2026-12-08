'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

/** True when `href` is the current page, or (unless `exact`) one of its sub-pages. */
export function isActivePath(pathname: string, href: string, exact = false): boolean {
  if (pathname === href) return true;
  return !exact && href !== '/' && pathname.startsWith(`${href}/`);
}

/** Link that marks the current page with aria-current, styled via `activeClassName`. */
export function NavLink({
  href,
  exact,
  className = '',
  activeClassName = '',
  children,
}: {
  href: string;
  exact?: boolean;
  className?: string;
  activeClassName?: string;
  children: ReactNode;
}) {
  const active = isActivePath(usePathname(), href, exact);
  return (
    <Link href={href} aria-current={active ? 'page' : undefined} className={`${className} ${active ? activeClassName : ''}`}>
      {children}
    </Link>
  );
}
