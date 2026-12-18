import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-tight whitespace-nowrap',
  {
    variants: {
      variant: {
        signal: 'bg-signal-100 text-ink border border-signal-500/40',
        signalDark: 'bg-signal-500/15 text-signal-500 border border-signal-500/35',
        navy: 'bg-navy-800 text-neutral-0',
        steel: 'bg-steel-600/12 text-steel-600 border border-steel-600/25',
        neutral: 'bg-mist-100 text-navy-900 border border-neutral-200',
        neutralDark: 'bg-navy-700 text-neutral-200 border border-line-400',
        success: 'bg-success/12 text-success border border-success/25',
        danger: 'bg-danger/10 text-danger border border-danger/25',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

