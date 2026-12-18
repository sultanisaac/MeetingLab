'use client';

import * as React from 'react';
import { FlaskConical, X } from 'lucide-react';
import { commonCopy } from '@/i18n/en/common';

export function DemoBanner({ enabled }: { enabled: boolean }) {
  const [dismissed, setDismissed] = React.useState(false);

  if (!enabled || dismissed) return null;

  return (
    <div className="no-print border-b border-line-400/60 bg-navy-950 text-neutral-200">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 text-xs sm:px-6">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-signal-500/15 px-2 py-0.5 font-lab text-[10px] font-bold uppercase tracking-wider text-signal-500">
            <FlaskConical className="h-3 w-3" />
            DEMO
          </span>
          <span className="leading-snug">{commonCopy.demoBanner}</span>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss demo notice"
          className="rounded-[6px] p-1 text-neutral-400 transition-colors hover:bg-navy-800 hover:text-neutral-0 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

