'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { Menu, X, ArrowRight, ShieldCheck, LayoutDashboard, Globe } from 'lucide-react';
import { getDictionary, type SupportedLocale } from '@/i18n';
import { setLocaleAction } from '@/server/actions/locale';
import { BrandLogo } from './brand-logo';
import { Button } from '@/components/ui/button';
import type { UserRole } from '@/domain/schemas';

export function MarketingHeader({
  userSummary,
  locale = 'en',
}: {
  userSummary: { name: string; role: UserRole } | null;
  locale?: SupportedLocale;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [switchingLocale, setSwitchingLocale] = React.useState(false);
  const nav = getDictionary(locale).common.nav;

  const navLinks = [
    { href: '/virtual-office', label: nav.virtualOffice },
    { href: '/rooms', label: nav.rooms },
    { href: '/pricing', label: nav.pricing },
    { href: '/locations', label: nav.locations },
    { href: '/contact', label: nav.contact },
  ];

  const handleLocaleSwitch = async (nextLocale: SupportedLocale) => {
    if (nextLocale === locale || switchingLocale) return;
    setSwitchingLocale(true);
    try {
      await setLocaleAction(nextLocale);
      router.refresh();
    } finally {
      setSwitchingLocale(false);
    }
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-neutral-200 bg-neutral-0/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" aria-label="MeetingLab Home" className="shrink-0">
          <BrandLogo dark={false} />
        </Link>

        {/* Desktop Nav — crisp light style with gold active underline */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
          {navLinks.map((item) => {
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
          <div
            role="group"
            aria-label="Language switcher"
            className="inline-flex items-center rounded-full border border-neutral-200 bg-cloud-50 p-0.5 font-lab text-[11px] font-bold"
          >
            <Globe className="ml-1.5 mr-1 h-3 w-3 text-steel-600" />
            <button
              type="button"
              disabled={switchingLocale}
              onClick={() => void handleLocaleSwitch('en')}
              data-testid="locale-toggle-en"
              className={`rounded-full px-2 py-0.5 transition-colors cursor-pointer ${
                locale === 'en' ? 'bg-navy-900 text-neutral-0' : 'text-slate-500 hover:text-navy-900'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              disabled={switchingLocale}
              onClick={() => void handleLocaleSwitch('id')}
              data-testid="locale-toggle-id"
              className={`rounded-full px-2 py-0.5 transition-colors cursor-pointer ${
                locale === 'id' ? 'bg-navy-900 text-neutral-0' : 'text-slate-500 hover:text-navy-900'
              }`}
            >
              ID
            </button>
          </div>

          {userSummary ? (
            <Button variant="outline" size="sm" asChild>
              <Link href={userSummary.role === 'admin' ? '/admin' : '/portal'}>
                {userSummary.role === 'admin' ? (
                  <ShieldCheck className="h-4 w-4 text-steel-600" />
                ) : (
                  <LayoutDashboard className="h-4 w-4 text-steel-600" />
                )}
                {userSummary.role === 'admin' ? nav.admin : nav.portal}
              </Link>
            </Button>
          ) : (
            <Button variant="ghost" size="sm" asChild>
              <Link href="/login">{nav.signIn}</Link>
            </Button>
          )}
          <Button variant="primary" size="sm" asChild>
            <Link href="/book">
              {nav.bookRoom}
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
          <div className="mb-3 flex items-center justify-between rounded-[10px] border border-neutral-200 bg-cloud-50 px-3 py-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-900">
              <Globe className="h-3.5 w-3.5 text-steel-600" />
              Language / Bahasa
            </span>
            <div className="inline-flex rounded-full border border-neutral-200 bg-neutral-0 p-0.5 font-lab text-[11px] font-bold">
              <button
                type="button"
                onClick={() => void handleLocaleSwitch('en')}
                className={`rounded-full px-2.5 py-0.5 cursor-pointer ${
                  locale === 'en' ? 'bg-navy-900 text-neutral-0' : 'text-slate-500'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => void handleLocaleSwitch('id')}
                className={`rounded-full px-2.5 py-0.5 cursor-pointer ${
                  locale === 'id' ? 'bg-navy-900 text-neutral-0' : 'text-slate-500'
                }`}
              >
                ID
              </button>
            </div>
          </div>
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {navLinks.map((item) => {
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
                  {userSummary.role === 'admin' ? nav.admin : nav.portal}
                </Link>
              </Button>
            ) : (
              <Button variant="outline" asChild onClick={() => setMobileOpen(false)}>
                <Link href="/login">{nav.signIn}</Link>
              </Button>
            )}
            <Button variant="primary" asChild onClick={() => setMobileOpen(false)}>
              <Link href="/book">
                {nav.bookRoom}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
