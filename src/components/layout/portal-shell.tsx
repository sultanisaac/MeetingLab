'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import {
  LayoutDashboard,
  Mail,
  CalendarDays,
  Gauge,
  CreditCard,
  FileText,
  Users,
  Settings,
  Bell,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  LogOut,
  Plus,
  Building2,
  ShieldCheck,
  CheckCheck,
} from 'lucide-react';
import { formatIsoToWib } from '@/domain/format';
import type { NotificationItem, UserRole } from '@/domain/schemas';
import { logoutAction } from '@/server/actions/auth';
import { markAllNotificationsReadAction } from '@/server/actions/portal';
import { BrandLogo } from './brand-logo';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

const PORTAL_NAV = [
  { href: '/portal', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/portal/mail', label: 'Mail & Packages', icon: Mail },
  { href: '/portal/bookings', label: 'Bookings', icon: CalendarDays },
  { href: '/portal/usage', label: 'Quota & Usage', icon: Gauge },
  { href: '/portal/billing', label: 'Billing', icon: CreditCard },
  { href: '/portal/documents', label: 'Documents', icon: FileText },
  { href: '/portal/team', label: 'Team', icon: Users },
  { href: '/portal/settings', label: 'Settings', icon: Settings },
];

export function PortalShell({
  user,
  companyName,
  planName,
  locationName,
  notifications,
  unreadMailCount,
  children,
}: {
  user: { name: string; email: string; role: UserRole };
  companyName: string;
  planName: string;
  locationName: string;
  notifications: NotificationItem[];
  unreadMailCount: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [bellOpen, setBellOpen] = React.useState(false);
  const [markedAllRead, setMarkedAllRead] = React.useState(false);

  const notifList = markedAllRead
    ? notifications.map((n) => ({ ...n, read: true }))
    : notifications;

  const unreadNotifs = notifList.filter((n) => !n.read).length;

  const handleMarkAllRead = async () => {
    setMarkedAllRead(true);
    await markAllNotificationsReadAction();
  };

  return (
    <div className="flex min-h-screen bg-cloud-50">
      {/* Desktop Collapsible Deep Navy Sidebar */}
      <aside
        className={`no-print hidden shrink-0 flex-col border-r border-line-400/40 bg-navy-950 text-neutral-0 transition-all duration-200 lg:sticky lg:top-0 lg:flex lg:h-screen ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-line-400/30 px-4">
          {!collapsed ? (
            <Link href="/">
              <BrandLogo dark />
            </Link>
          ) : (
            <Link
              href="/portal"
              aria-label="MeetingLab Portal"
              className="mx-auto flex h-9 w-9 items-center justify-center rounded-[8px] border border-signal-500/50 bg-navy-900 font-lab text-xs font-extrabold text-signal-500"
            >
              ML
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-[6px] p-1.5 text-neutral-400 hover:bg-navy-800 hover:text-neutral-0 cursor-pointer"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Company Switcher Pill */}
        {!collapsed ? (
          <div className="border-b border-line-400/30 p-3.5">
            <div className="rounded-[12px] border border-line-400/40 bg-navy-900 p-3">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 shrink-0 text-signal-500" />
                <p className="truncate text-xs font-bold text-neutral-0">{companyName}</p>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-neutral-300">
                <span className="truncate">{locationName}</span>
                <span className="shrink-0 rounded-full bg-signal-500/15 px-2 py-0.5 font-lab text-[10px] font-bold text-signal-500">
                  {planName}
                </span>
              </div>
            </div>
          </div>
        ) : null}

        {/* Nav Links */}
        <nav aria-label="Portal sidebar" className="flex-1 space-y-1 overflow-y-auto p-3">
          {PORTAL_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/portal'
                ? pathname === '/portal'
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={`relative flex items-center justify-between rounded-[10px] px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-navy-800 text-neutral-0'
                    : 'text-neutral-300 hover:bg-navy-900 hover:text-neutral-0'
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="portal-sidebar-indicator"
                    className="absolute bottom-2 left-0 top-2 w-1 rounded-r-full bg-signal-500"
                  />
                ) : null}
                <span className="flex items-center gap-3">
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-signal-500' : ''}`} />
                  {!collapsed ? <span>{item.label}</span> : null}
                </span>
                {!collapsed && item.href === '/portal/mail' && unreadMailCount > 0 ? (
                  <span className="rounded-full bg-signal-500 px-1.5 py-0.5 font-lab text-[10px] font-extrabold text-ink">
                    {unreadMailCount}
                  </span>
                ) : null}
              </Link>
            );
          })}

          {user.role === 'admin' ? (
            <Link
              href="/admin"
              className="mt-4 flex items-center gap-3 rounded-[10px] border border-signal-500/35 bg-signal-500/10 px-3 py-2.5 text-sm font-semibold text-signal-500 hover:bg-signal-500/20"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              {!collapsed ? <span>Switch to Admin</span> : null}
            </Link>
          ) : null}
        </nav>

        {/* Bottom User & Sign Out */}
        <div className="border-t border-line-400/30 p-3">
          {!collapsed ? (
            <div className="mb-2 px-2">
              <p className="truncate text-xs font-bold text-neutral-0">{user.name}</p>
              <p className="truncate font-lab text-[10px] text-neutral-400">{user.email}</p>
            </div>
          ) : null}
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-[8px] px-3 py-2 text-xs font-semibold text-neutral-300 hover:bg-navy-800 hover:text-neutral-0 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              {!collapsed ? <span>Sign out</span> : null}
            </button>
          </form>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen ? (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-navy-950 text-neutral-0">
            <div className="flex h-16 items-center justify-between border-b border-line-400/30 px-4">
              <BrandLogo dark />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded p-1.5 text-neutral-300 hover:bg-navy-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {PORTAL_NAV.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === '/portal'
                    ? pathname === '/portal'
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center justify-between rounded-[10px] px-3 py-2.5 text-sm font-medium ${
                      active ? 'bg-navy-800 text-signal-500' : 'text-neutral-200'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {item.href === '/portal/mail' && unreadMailCount > 0 ? (
                      <Badge variant="signal">{unreadMailCount}</Badge>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
            <div className="border-t border-line-400/30 p-3">
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-[8px] bg-navy-800 py-2.5 text-xs font-semibold text-neutral-0"
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </form>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-0 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open portal navigation"
              className="shrink-0 rounded-[8px] border border-neutral-200 p-2 text-navy-900 lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-navy-900">{companyName}</p>
              <p className="truncate font-lab text-[11px] text-slate-500">
                {locationName} · {planName}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button asChild size="sm" variant="primary">
              <Link href="/book">
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Book room</span>
                <span className="sm:hidden">Book</span>
              </Link>
            </Button>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((o) => !o)}
                aria-label="Notifications"
                data-testid="portal-notif-bell"
                className="relative flex h-10 w-10 items-center justify-center rounded-[10px] border border-neutral-200 bg-cloud-50 text-navy-900 hover:bg-mist-100 cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadNotifs > 0 ? (
                  <span
                    data-testid="portal-notif-count"
                    className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-signal-500 px-1 font-lab text-[10px] font-extrabold text-ink"
                  >
                    {unreadNotifs}
                  </span>
                ) : null}
              </button>

              {bellOpen ? (
                <div className="fixed left-4 right-4 top-[72px] z-50 rounded-[18px] border border-neutral-200 bg-neutral-0 p-3 shadow-[var(--shadow-floating)] sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96">
                  <div className="flex items-center justify-between border-b border-neutral-200 pb-2.5 px-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-navy-900">
                      Notifications
                    </span>
                    {unreadNotifs > 0 ? (
                      <button
                        type="button"
                        onClick={() => void handleMarkAllRead()}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-steel-600 hover:text-navy-900 cursor-pointer"
                      >
                        <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                      </button>
                    ) : null}
                  </div>
                  <div className="mt-2 max-h-80 space-y-1.5 overflow-y-auto">
                    {notifList.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-500">All caught up.</p>
                    ) : (
                      notifList.slice(0, 12).map((n) => (
                        <Link
                          key={n.id}
                          href={n.href}
                          onClick={() => setBellOpen(false)}
                          className={`block rounded-[12px] p-3 text-left transition-colors ${
                            n.read
                              ? 'bg-neutral-0 hover:bg-cloud-50'
                              : 'bg-signal-100/60 hover:bg-signal-100'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-navy-900">{n.title}</p>
                            {!n.read ? (
                              <span className="h-2 w-2 shrink-0 rounded-full bg-signal-600" />
                            ) : null}
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500">{n.body}</p>
                          <p className="mt-1 font-lab text-[10px] text-neutral-500">
                            {formatIsoToWib(n.createdAt)} WIB
                          </p>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-12">{children}</main>
      </div>
    </div>
  );
}
