'use client';

import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[8px] text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-500 disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none',
  {
    variants: {
      variant: {
        primary: 'bg-signal-500 text-ink hover:bg-signal-600 active:bg-signal-600',
        secondary: 'bg-steel-600 text-neutral-0 hover:bg-navy-800',
        dark: 'bg-navy-900 text-neutral-0 hover:bg-navy-800',
        outline:
          'border border-neutral-300 bg-neutral-0 text-navy-900 hover:bg-mist-100 hover:border-navy-700',
        outlineDark:
          'border border-line-400 bg-transparent text-neutral-0 hover:bg-navy-700 hover:border-signal-500',
        ghost: 'text-navy-900 hover:bg-mist-100',
        ghostDark: 'text-neutral-200 hover:bg-navy-700 hover:text-neutral-0',
        danger: 'bg-danger text-neutral-0 hover:bg-danger/90',
        success: 'bg-success text-neutral-0 hover:bg-success/90',
      },
      size: {
        sm: 'h-9 px-3.5 text-xs',
        md: 'h-10 px-4.5 text-sm',
        lg: 'h-12 px-6 text-base',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { buttonVariants };

