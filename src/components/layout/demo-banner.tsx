'use client';

import * as React from 'react';
import { FlaskConical, X } from 'lucide-react';
import { commonCopy } from '@/i18n/en/common';

export function DemoBanner({ enabled }: { enabled: boolean }) {
  const [dismissed, setDismissed] = React.useState(false);

  if (!enabled || dismissed) return null;

  return (
    <div className="no-print border-b border-signal-500/45 bg-signal-100 text-ink">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-1.5 text-xs sm:px-6">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-signal-500 px-2 py-0.5 font-lab text-[10px] font-extrabold uppercase tracking-wider text-ink">
            <FlaskConical className="h-3 w-3" />
            DEMO
          </span>
          <span className="font-medium leading-snug text-navy-900">{commonCopy.demoBanner}</span>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss demo notice"
          className="rounded-[6px] p-1 text-navy-900/70 transition-colors hover:bg-signal-500/25 hover:text-ink cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
