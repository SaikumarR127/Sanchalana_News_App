'use client';

import {
  Bell,
  Clapperboard,
  Flag,
  IdCard,
  LayoutDashboard,
  LayoutList,
  LogOut,
  Menu,
  Newspaper,
  ScrollText,
  Settings,
  Users,
  Video,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

import { useT } from '@/lib/i18n';
import { can, type Permission } from '@/lib/permissions';
import { useStore } from '@/lib/store';
import { useFormat } from '@/lib/use-format';

import { BrandMark } from './BrandMark';
import { LanguageToggle } from './LanguageToggle';
import { cx, FullPageLoader } from './ui';

type NavItem = { href: string; label: string; icon: ReactNode; permission?: Permission; count?: number };

export function DashboardShell({ children }: { children: ReactNode }) {
  const { status, user, db, signOut } = useStore();
  const t = useT();
  const { roleName } = useFormat();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const mustLeave = status !== 'loading' && status !== 'ready';
  useEffect(() => {
    if (mustLeave) router.replace('/login');
  }, [mustLeave, router]);

  if (status !== 'ready' || !user) return <FullPageLoader />;

  const allNav: NavItem[] = [
    { href: '/', label: t('nav_overview'), icon: <LayoutDashboard className="size-4" /> },
    {
      href: '/articles',
      label: t('nav_articles'),
      icon: <Newspaper className="size-4" />,
      count: db.articles.filter((a) => a.status === 'review').length,
    },
    { href: '/videos', label: t('nav_videos'), icon: <Clapperboard className="size-4" /> },
    {
      href: '/viewer-videos',
      label: t('nav_viewerVideos'),
      icon: <Video className="size-4" />,
      permission: 'videos.manage',
      count: db.viewerVideos.filter((v) => v.status === 'pending').length,
    },
    {
      href: '/viewer-kyc',
      label: t('nav_viewerKyc'),
      icon: <IdCard className="size-4" />,
      permission: 'kyc.review',
      count: db.kycRequests.filter((k) => k.status === 'pending').length,
    },
    { href: '/home-layout', label: t('nav_home'), icon: <LayoutList className="size-4" />, permission: 'layout.manage' },
    { href: '/notifications', label: t('nav_notifications'), icon: <Bell className="size-4" />, permission: 'notifications.send' },
    {
      href: '/reports',
      label: t('nav_reports'),
      icon: <Flag className="size-4" />,
      permission: 'reports.manage',
      count: db.reports.filter((r) => r.status === 'open').length,
    },
    { href: '/users', label: t('nav_users'), icon: <Users className="size-4" />, permission: 'users.manage' },
    { href: '/audit', label: t('nav_audit'), icon: <ScrollText className="size-4" />, permission: 'audit.view' },
    { href: '/settings', label: t('nav_settings'), icon: <Settings className="size-4" />, permission: 'settings.manage' },
  ];
  const nav = allNav.filter((n) => !n.permission || can(user.role, n.permission));

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  const sidebar = (
    <nav className="flex h-full flex-col gap-1 p-3">
      <div className="mb-4 flex items-center gap-2.5 px-2 pt-1">
        <BrandMark />
        <div className="leading-tight">
          <div className="text-sm font-bold text-white">{t('appName')}</div>
          <div className="text-[11px] text-zinc-400">{t('adminDashboard')}</div>
        </div>
      </div>
      {nav.map((n) => (
        <Link
          key={n.href}
          href={n.href}
          onClick={() => setMenuOpen(false)}
          className={cx(
            'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition',
            isActive(n.href) ? 'bg-sidebar-hover text-white' : 'text-zinc-400 hover:bg-sidebar-hover hover:text-white',
          )}
        >
          {n.icon}
          <span className="flex-1">{n.label}</span>
          {n.count ? <span className="rounded-full bg-brand px-1.5 text-[11px] font-bold text-white">{n.count}</span> : null}
        </Link>
      ))}
      <div className="mt-auto rounded-lg border border-zinc-800 p-3">
        <div className="text-sm font-semibold text-white">{user.name}</div>
        <div className="text-xs text-zinc-400">
          {roleName(user.role)} · {user.email}
        </div>
        <button
          type="button"
          onClick={signOut}
          className="mt-3 flex items-center gap-1.5 text-xs font-medium text-zinc-300 hover:text-white"
        >
          <LogOut className="size-3.5" /> {t('signOut')}
        </button>
      </div>
    </nav>
  );

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 bg-sidebar md:block">{sidebar}</aside>

      {menuOpen ? (
        <div className="fixed inset-0 z-30 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMenuOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-sidebar">
            <button
              type="button"
              aria-label={t('closeMenu')}
              className="absolute top-3 right-3 text-zinc-400"
              onClick={() => setMenuOpen(false)}
            >
              <X className="size-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-3 border-b border-zinc-200 bg-white px-4 py-2 text-xs">
          <button type="button" className="md:hidden" aria-label={t('openMenu')} onClick={() => setMenuOpen(true)}>
            <Menu className="size-5" />
          </button>
          <span className="flex-1" />
          <LanguageToggle />
        </div>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
