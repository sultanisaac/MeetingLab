'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { FlaskConical, LayoutDashboard, ShieldCheck, X } from 'lucide-react';
import type { UserRole } from '@/domain/schemas';
import { getDictionary, type SupportedLocale } from '@/i18n';
import { demoQuickLoginAction } from '@/server/actions/auth';

export function DemoBanner({
  enabled,
  currentRole = null,
  locale = 'en',
}: {
  enabled: boolean;
  currentRole?: UserRole | null;
  locale?: SupportedLocale;
}) {
  const router = useRouter();
  const [dismissed, setDismissed] = React.useState(false);
  const [switching, setSwitching] = React.useState<'tenant' | 'admin' | null>(null);

  if (!enabled || dismissed) return null;

  const bannerCopy = getDictionary(locale).common.demoBanner;
  const isTenant = currentRole === 'tenant_owner' || currentRole === 'tenant_member';
  const isAdmin = currentRole === 'admin';

  const handleSwitch = async (persona: 'tenant' | 'admin') => {
    setSwitching(persona);
    try {
      const res = await demoQuickLoginAction(persona);
      if (res.ok && res.redirectTo) {
        router.push(res.redirectTo);
        router.refresh();
      }
    } finally {
      setSwitching(null);
    }
  };

  return (
    <div className="no-print border-b border-signal-500/45 bg-signal-100 text-ink">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-xs sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-signal-500 px-2 py-0.5 font-lab text-[10px] font-extrabold uppercase tracking-wider text-ink">
            <FlaskConical className="h-3 w-3" />
            DEMO
          </span>
          <span className="font-medium leading-snug text-navy-900">{bannerCopy}</span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="hidden font-lab text-[10px] font-bold uppercase tracking-wider text-navy-900/65 md:inline">
            Quick tour:
          </span>
          <button
            type="button"
            disabled={switching !== null}
            onClick={() => void handleSwitch('tenant')}
            data-testid="demo-switch-tenant"
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
              isTenant
                ? 'bg-navy-900 text-signal-500'
                : 'border border-navy-900/20 bg-neutral-0/80 text-navy-900 hover:bg-navy-900 hover:text-neutral-0'
            }`}
          >
            <LayoutDashboard className="h-3 w-3" />
            <span>{switching === 'tenant' ? 'Opening…' : 'Tenant'}</span>
            <span className="hidden sm:inline">{switching === 'tenant' ? '' : 'Portal'}</span>
          </button>
          <button
            type="button"
            disabled={switching !== null}
            onClick={() => void handleSwitch('admin')}
            data-testid="demo-switch-admin"
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
              isAdmin
                ? 'bg-navy-900 text-signal-500'
                : 'border border-navy-900/20 bg-neutral-0/80 text-navy-900 hover:bg-navy-900 hover:text-neutral-0'
            }`}
          >
            <ShieldCheck className="h-3 w-3" />
            <span>{switching === 'admin' ? 'Opening…' : 'Admin'}</span>
            <span className="hidden sm:inline">{switching === 'admin' ? '' : 'Console'}</span>
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss demo notice"
            className="ml-0.5 rounded-[6px] p-1 text-navy-900/70 transition-colors hover:bg-signal-500/25 hover:text-ink cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
