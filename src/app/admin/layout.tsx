import type { Metadata } from 'next';
import { LogoutButton } from '@/components/account/logout-button';
import { NavLink } from '@/components/nav-link';
import { requireAdmin } from '@/server/session';

export const metadata: Metadata = { title: 'หลังบ้าน', robots: { index: false, follow: false } };

const nav = [
  { href: '/admin', label: 'ภาพรวม' },
  { href: '/admin/home', label: 'หน้าแรก' },
  { href: '/admin/gallery', label: 'ผลงาน' },
  { href: '/admin/commission', label: 'ราคา' },
  { href: '/admin/tos', label: 'เงื่อนไข' },
  { href: '/admin/privacy', label: 'ความเป็นส่วนตัว' },
  { href: '/admin/links', label: 'ลิงก์' },
  { href: '/admin/team', label: 'ทีมงาน' },
] as const;

/**
 * Gate for the whole admin area. Layouts do not re-run on every client navigation,
 * so each page and every action ALSO calls requireAdmin(); this one is for the 404.
 */
export default async function AdminLayout({ children }: LayoutProps<'/admin'>) {
  const admin = await requireAdmin();
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-display text-sm uppercase tracking-[0.12em] text-peach-ink">หลังบ้าน</p>
        <div className="flex items-center gap-3 text-sm text-ink-muted">
          {admin.email}
          <LogoutButton className="underline underline-offset-4 hover:text-ink disabled:opacity-60" />
        </div>
      </div>
      <nav aria-label="เมนูหลังบ้าน" className="flex flex-wrap gap-2 text-sm">
        {nav.map((n) => (
          <NavLink
            key={n.href}
            href={n.href}
            exact={n.href === '/admin'}
            className="rounded-full border border-peach-soft px-3 py-1 hover:bg-page/60"
            activeClassName="border-peach-ink! bg-peach font-medium"
          >
            {n.label}
          </NavLink>
        ))}
      </nav>
      {children}
    </div>
  );
}
