import * as React from 'react';
import { cn } from '@/lib/utils';

export function BrandLogo({
  dark = true,
  className,
}: {
  dark?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <span className="relative flex h-8 w-8 items-center justify-center rounded-[8px] border border-signal-500/50 bg-navy-950">
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" aria-hidden="true">
          <rect
            x="3"
            y="4"
            width="18"
            height="16"
            rx="2.5"
            fill="none"
            stroke="#596772"
            strokeWidth="1.5"
          />
          <path
            d="M7 15V9L12 13L17 9V15"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="17.5" cy="7.5" r="2.2" fill="#FDC417" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            'text-[15px] font-extrabold tracking-tight',
            dark ? 'text-neutral-0' : 'text-navy-900',
          )}
        >
          Meeting<span className={dark ? 'text-signal-500' : 'text-steel-600'}>Lab</span>
        </span>
        <span
          className={cn(
            'font-lab text-[9px] uppercase tracking-[0.18em]',
            dark ? 'text-neutral-400' : 'text-slate-500',
          )}
        >
          JAKARTA PUSAT
        </span>
      </span>
    </span>
  );
}

