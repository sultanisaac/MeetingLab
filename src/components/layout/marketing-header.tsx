'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import { Menu, X, ArrowRight, ShieldCheck, LayoutDashboard, Globe } from 'lucide-react';
import { BrandLogo } from './brand-logo';
import { Button } from '@/components/ui/button';
import type { UserRole } from '@/domain/schemas';

const NAV_LINKS = [
  { href: '/virtual-office', label: 'Virtual Office' },
  { href: '/rooms', label: 'Meeting Rooms' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/locations', label: 'Locations' },
  { href: '/contact', label: 'Book a Tour' },
];

export function MarketingHeader({
  userSummary,
}: {
  userSummary: { name: string; role: UserRole } | null;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <header className="no-print sticky top-0 z-40 border-b border-neutral-200 bg-neutral-0/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" aria-label="MeetingLab Home" className="shrink-0">
          <BrandLogo dark={false} />
        </Link>

        {/* Desktop Nav — crisp light style with gold active underline */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== '/' && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative rounded-[8px] px-3.5 py-2 text-sm font-semibold transition-colors ${
                  active ? 'text-navy-900' : 'text-slate-500 hover:text-navy-900'
                }`}
              >
                {item.label}
                {active ? (
                  <motion.span
                    layoutId="marketing-nav-indicator"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-x-3 bottom-0.5 h-0.5 rounded-full bg-signal-500"
                  />
                ) : null}
              </Link>
            );
          })}
        </nav>

        {/* Right Utility Actions */}
        <div className="hidden items-center gap-2.5 lg:flex">
          <span
            title="English (Bahasa Indonesia coming soon)"
            className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-cloud-50 px-2.5 py-1 font-lab text-[11px] font-bold text-navy-900"
          >
            <Globe className="h-3 w-3 text-steel-600" />
            EN
          </span>

          {userSummary ? (
            <Button variant="outline" size="sm" asChild>
              <Link href={userSummary.role === 'admin' ? '/admin' : '/portal'}>
                {userSummary.role === 'admin' ? (
                  <ShieldCheck className="h-4 w-4 text-steel-600" />
                ) : (
                  <LayoutDashboard className="h-4 w-4 text-steel-600" />
                )}
                {userSummary.role === 'admin' ? 'Admin Console' : 'Tenant Portal'}
              </Link>
            </Button>
          ) : (
            <Button variant="ghost" size="sm" asChild>
              <Link href="/login">Sign in</Link>
            </Button>
          )}
          <Button variant="primary" size="sm" asChild>
            <Link href="/book">
              Book a room
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-neutral-300 bg-neutral-0 text-navy-900 lg:hidden cursor-pointer"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Dropdown (Light Crisp Style) */}
      {mobileOpen ? (
        <div className="border-t border-neutral-200 bg-neutral-0 px-4 pb-5 pt-3 shadow-[var(--shadow-floating)] lg:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-[8px] px-3 py-2.5 text-sm font-semibold ${
                    active
                      ? 'bg-signal-100 text-ink'
                      : 'text-navy-900 hover:bg-cloud-50'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-4 flex flex-col gap-2 border-t border-neutral-200 pt-4">
            {userSummary ? (
              <Button variant="outline" asChild onClick={() => setMobileOpen(false)}>
                <Link href={userSummary.role === 'admin' ? '/admin' : '/portal'}>
                  {userSummary.role === 'admin' ? 'Admin Console' : 'Tenant Portal'}
                </Link>
              </Button>
            ) : (
              <Button variant="outline" asChild onClick={() => setMobileOpen(false)}>
                <Link href="/login">Sign in / Demo login</Link>
              </Button>
            )}
            <Button variant="primary" asChild onClick={() => setMobileOpen(false)}>
              <Link href="/book">
                Book a room
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
