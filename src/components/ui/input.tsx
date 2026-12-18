import * as React from 'react';
import { cn } from '@/lib/utils';

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type = 'text', ...props }, ref) => (
  <input
    type={type}
    ref={ref}
    className={cn(
      'flex h-10 w-full rounded-[8px] border border-neutral-300 bg-neutral-0 px-3.5 py-2 text-sm text-ink placeholder:text-neutral-500 transition-colors focus-visible:border-navy-800 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-signal-500 disabled:cursor-not-allowed disabled:bg-mist-100 disabled:opacity-60',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'flex min-h-[96px] w-full rounded-[8px] border border-neutral-300 bg-neutral-0 px-3.5 py-2.5 text-sm text-ink placeholder:text-neutral-500 transition-colors focus-visible:border-navy-800 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-signal-500 disabled:cursor-not-allowed disabled:bg-mist-100 disabled:opacity-60',
      className,
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export const SelectNative = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'flex h-10 w-full rounded-[8px] border border-neutral-300 bg-neutral-0 px-3 py-2 text-sm text-ink transition-colors focus-visible:border-navy-800 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-signal-500 disabled:cursor-not-allowed disabled:bg-mist-100 disabled:opacity-60',
      className,
    )}
    {...props}
  >
    {children}
  </select>
));
SelectNative.displayName = 'SelectNative';

export function FieldLabel({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn('block text-xs font-semibold uppercase tracking-wider text-navy-900 mb-1.5', className)}
      {...props}
    />
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
      {message}
    </p>
  );
}

