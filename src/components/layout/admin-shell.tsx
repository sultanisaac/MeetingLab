'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import {
  CalendarClock,
  Building2,
  DoorOpen,
  Inbox,
  UserCheck,
  BarChart3,
  FlaskConical,
  LogOut,
  Menu,
  X,
  ExternalLink,
} from 'lucide-react';
import { logoutAction } from '@/server/actions/auth';
import { BrandLogo } from './brand-logo';
import { Badge } from '@/components/ui/badge';

const ADMIN_NAV = [
  { href: '/admin', label: 'Today Board & Mail', icon: CalendarClock },
  { href: '/admin/mail', label: 'Mailroom Queue', icon: Inbox },
  { href: '/admin/tenants', label: 'Tenants', icon: Building2 },
  { href: '/admin/rooms', label: 'Rooms & Pricing', icon: DoorOpen },
  { href: '/admin/leads', label: 'Leads & Tours', icon: UserCheck },
  { href: '/admin/revenue', label: 'Revenue & Occupancy', icon: BarChart3 },
  { href: '/admin/demo', label: 'Demo Controls', icon: FlaskConical },
];

export function AdminShell({
  adminName,
  adminEmail,
  newLeadsCount,
  pendingMailCount = 0,
  children,
}: {
  adminName: string;
  adminEmail: string;
  newLeadsCount: number;
  pendingMailCount?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className="flex min-h-screen bg-cloud-50">
      {/* Desktop Navy Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-line-400/40 bg-navy-950 text-neutral-0 lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="flex h-16 items-center justify-between border-b border-line-400/30 px-4">
          <Link href="/admin">
            <BrandLogo dark />
          </Link>
          <Badge variant="signalDark" className="font-lab text-[10px]">
            OPS
          </Badge>
        </div>

        <nav aria-label="Admin navigation" className="flex-1 space-y-1 overflow-y-auto p-3">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/admin'
                ? pathname === '/admin'
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex items-center justify-between rounded-[10px] px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-navy-800 text-neutral-0'
                    : 'text-neutral-300 hover:bg-navy-900 hover:text-neutral-0'
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="admin-sidebar-indicator"
                    className="absolute bottom-2 left-0 top-2 w-1 rounded-r-full bg-signal-500"
                  />
                ) : null}
                <span className="flex items-center gap-3">
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-signal-500' : ''}`} />
                  <span>{item.label}</span>
                </span>
                {item.href === '/admin/leads' && newLeadsCount > 0 ? (
                  <span className="rounded-full bg-signal-500 px-1.5 py-0.5 font-lab text-[10px] font-extrabold text-ink">
                    {newLeadsCount}
                  </span>
                ) : null}
                {item.href === '/admin/mail' && pendingMailCount > 0 ? (
                  <span className="rounded-full bg-signal-500 px-1.5 py-0.5 font-lab text-[10px] font-extrabold text-ink">
                    {pendingMailCount}
                  </span>
                ) : null}
              </Link>
            );
          })}

          <div className="pt-4">
            <Link
              href="/"
              className="flex items-center gap-2 rounded-[10px] border border-line-400/40 px-3 py-2 text-xs font-semibold text-neutral-300 hover:bg-navy-800 hover:text-neutral-0"
            >
              <ExternalLink className="h-3.5 w-3.5 text-signal-500" />
              View public website
            </Link>
          </div>
        </nav>

        <div className="border-t border-line-400/30 p-3">
          <div className="mb-2 px-2">
            <p className="truncate text-xs font-bold text-neutral-0">{adminName}</p>
            <p className="truncate font-lab text-[10px] text-neutral-400">{adminEmail}</p>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-[8px] px-3 py-2 text-xs font-semibold text-neutral-300 hover:bg-navy-800 hover:text-neutral-0 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </form>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-ink/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-navy-950 text-neutral-0">
            <div className="flex h-16 items-center justify-between border-b border-line-400/30 px-4">
              <BrandLogo dark />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded p-1.5 text-neutral-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === '/admin'
                    ? pathname === '/admin'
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
                    {item.href === '/admin/leads' && newLeadsCount > 0 ? (
                      <span className="rounded-full bg-signal-500 px-1.5 py-0.5 font-lab text-[10px] font-extrabold text-ink">
                        {newLeadsCount}
                      </span>
                    ) : null}
                    {item.href === '/admin/mail' && pendingMailCount > 0 ? (
                      <span className="rounded-full bg-signal-500 px-1.5 py-0.5 font-lab text-[10px] font-extrabold text-ink">
                        {pendingMailCount}
                      </span>
                    ) : null}
                  </Link>
                );
              })}

              <div className="pt-3">
                <Link
                  href="/"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-[10px] border border-line-400/40 px-3 py-2 text-xs font-semibold text-neutral-200"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-signal-500" />
                  View public website
                </Link>
              </div>
            </nav>
            <div className="border-t border-line-400/30 p-3">
              <div className="mb-2 px-2">
                <p className="truncate text-xs font-bold text-neutral-0">{adminName}</p>
                <p className="truncate font-lab text-[10px] text-neutral-400">{adminEmail}</p>
              </div>
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-[8px] bg-navy-800 py-2.5 text-xs font-semibold text-neutral-0 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </form>
            </div>
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between border-b border-neutral-200 bg-neutral-0 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open admin menu"
              className="rounded-[8px] border border-neutral-200 p-2 text-navy-900 lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-sm font-bold text-navy-900">MeetingLab Operations Console</p>
              <p className="font-lab text-[11px] text-slate-500">
                Central Jakarta · Menteng · Kebon Sirih · Thamrin
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant="signal" className="hidden sm:inline-flex font-lab">
              ADMIN ROLE
            </Badge>
          </div>
        </header>

        <main className="flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-12">{children}</main>
      </div>
    </div>
  );
}

