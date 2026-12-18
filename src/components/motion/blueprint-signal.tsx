'use client';

import * as React from 'react';
import { motion, AnimatePresence, useInView, useReducedMotion } from 'motion/react';
import { Mail, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * 1. Blueprint Grid: subtle technical hairlines that draw in on load
 *    with faint coordinate callouts like `MTG-KBS-03 · 14:00`.
 *    Supports both `light` (bright architectural paper) and `dark` variants.
 */
export function BlueprintGrid({
  className,
  variant = 'light',
}: {
  className?: string;
  variant?: 'light' | 'dark';
}) {
  const verticalLines = [10, 22, 34, 46, 58, 70, 82, 94];
  const horizontalLines = [14, 30, 46, 62, 78, 92];
  const coords = [
    { x: '10%', y: '14%', label: 'MTG-KBS-01 · 09:00' },
    { x: '46%', y: '30%', label: 'MTG-KBS-03 · 14:00' },
    { x: '82%', y: '14%', label: 'MTG-THM-03 · 15:30' },
    { x: '22%', y: '78%', label: 'WIB UTC+7 · JKT-PST' },
    { x: '70%', y: '78%', label: 'MTG-MNT-03 · 11:00' },
  ];

  const isLight = variant === 'light';
  const strokeColor = isLight ? '#CED4DA' : '#596772';
  const crosshairColor = isLight ? '#E5AE0A' : '#FDC417';

  return (
    <div
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}
    >
      <svg
        className={cn('h-full w-full', isLight ? 'opacity-70' : 'opacity-35')}
        viewBox="0 0 1200 720"
        preserveAspectRatio="none"
      >
        {verticalLines.map((pct, i) => {
          const x = (pct / 100) * 1200;
          return (
            <motion.line
              key={`v-${pct}`}
              x1={x}
              y1={0}
              x2={x}
              y2={720}
              stroke={strokeColor}
              strokeWidth="0.75"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: isLight ? 0.65 : 0.45 }}
              transition={{ duration: 0.9, delay: i * 0.04, ease: 'easeOut' }}
            />
          );
        })}
        {horizontalLines.map((pct, i) => {
          const y = (pct / 100) * 720;
          return (
            <motion.line
              key={`h-${pct}`}
              x1={0}
              y1={y}
              x2={1200}
              y2={y}
              stroke={strokeColor}
              strokeWidth="0.75"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: isLight ? 0.55 : 0.4 }}
              transition={{ duration: 0.85, delay: 0.12 + i * 0.05, ease: 'easeOut' }}
            />
          );
        })}
        {/* Subtle technical crosshairs at key intersections */}
        {coords.map((c, idx) => {
          const cx = (parseFloat(c.x) / 100) * 1200;
          const cy = (parseFloat(c.y) / 100) * 720;
          return (
            <motion.g
              key={c.label}
              initial={{ opacity: 0 }}
              animate={{ opacity: isLight ? 0.85 : 0.9 }}
              transition={{ duration: 0.4, delay: 0.45 + idx * 0.08 }}
            >
              <line x1={cx - 5} y1={cy} x2={cx + 5} y2={cy} stroke={crosshairColor} strokeWidth="1.2" />
              <line x1={cx} y1={cy - 5} x2={cx} y2={cy + 5} stroke={crosshairColor} strokeWidth="1.2" />
            </motion.g>
          );
        })}
      </svg>

      {coords.map((c, idx) => (
        <motion.span
          key={c.label}
          style={{ left: c.x, top: c.y }}
          initial={{ opacity: 0 }}
          animate={{ opacity: isLight ? 0.55 : 0.42 }}
          transition={{ duration: 0.5, delay: 0.55 + idx * 0.08 }}
          className={cn(
            'absolute hidden translate-x-2 -translate-y-4 font-lab text-[10px] tracking-wider md:inline',
            isLight ? 'text-neutral-500' : 'text-neutral-300',
          )}
        >
          {c.label}
        </motion.span>
      ))}
    </div>
  );
}

/**
 * 3. Signal Pulse: soft gold radar ring used for live availability indicators and primary CTAs.
 *    Uses CSS `motion-reduce:hidden` + global MotionConfig so SSR & client HTML always match.
 */
export function SignalPulse({
  className,
  size = 'sm',
}: {
  className?: string;
  size?: 'xs' | 'sm' | 'md';
}) {
  const dims =
    size === 'xs' ? 'h-2 w-2' : size === 'md' ? 'h-3 w-3' : 'h-2.5 w-2.5';

  return (
    <span className={cn('relative inline-flex shrink-0 items-center justify-center', dims, className)}>
      <motion.span
        aria-hidden="true"
        className="absolute inset-0 rounded-full bg-signal-500 motion-reduce:hidden"
        initial={{ scale: 1, opacity: 0.7 }}
        animate={{ scale: 2.35, opacity: 0 }}
        transition={{ duration: 1.9, repeat: Infinity, ease: 'easeOut' }}
      />
      <span className={cn('relative rounded-full bg-signal-500', dims)} />
    </span>
  );
}

/**
 * 3b. Slot Lock Checkmark morph when selecting a slot.
 */
export function SlotLockCheck({ locked }: { locked: boolean }) {
  return (
    <AnimatePresence mode="wait">
      {locked ? (
        <motion.span
          key="locked"
          initial={{ scale: 0.4, opacity: 0, rotate: -20 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          exit={{ opacity: 0, scale: 0.6 }}
          transition={{ type: 'spring', stiffness: 520, damping: 24 }}
          className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-ink text-signal-500"
        >
          <Check className="h-3 w-3 stroke-[3]" />
        </motion.span>
      ) : null}
    </AnimatePresence>
  );
}

/**
 * 4. Mail Drop: envelope slides into an inbox tray and counter ticks up.
 */
export function MailDropBadge({
  count,
  label = 'New mail logged',
  dark = false,
  className,
}: {
  count: number;
  label?: string;
  dark?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'inline-flex items-center gap-3 rounded-[14px] border px-3.5 py-2.5',
        dark
          ? 'border-line-400/70 bg-navy-950/80 text-neutral-0'
          : 'border-neutral-200 bg-neutral-0 text-navy-900',
        className,
      )}
    >
      <div className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-[10px] bg-signal-500/15 text-signal-500">
        <motion.div
          key={count}
          initial={{ y: -14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 360, damping: 20 }}
        >
          <Mail className={cn('h-4 w-4', dark ? 'text-signal-500' : 'text-navy-900')} />
        </motion.div>
        <span
          aria-hidden="true"
          className="absolute bottom-1 left-2 right-2 h-0.5 rounded-full bg-signal-500/60"
        />
      </div>
      <div className="min-w-0">
        <p className={cn('text-xs font-medium', dark ? 'text-neutral-300' : 'text-slate-500')}>
          {label}
        </p>
        <div className="flex items-center gap-1.5">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={count}
              initial={{ y: 8, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -8, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className={cn(
                'font-lab text-sm font-bold',
                dark ? 'text-signal-500' : 'text-navy-900',
              )}
            >
              {count}
            </motion.span>
          </AnimatePresence>
          <span className={cn('text-xs', dark ? 'text-neutral-400' : 'text-neutral-500')}>
            awaiting action
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * 5a. Number Roll (Odometer): animates formatted prices/values smoothly when toggling Monthly <-> Yearly.
 */
export function NumberRoll({
  value,
  className,
}: {
  value: string;
  className?: string;
}) {
  return (
    <span className={cn('inline-flex overflow-hidden align-baseline font-lab', className)}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: '65%', opacity: 0 }}
          animate={{ y: '0%', opacity: 1 }}
          exit={{ y: '-65%', opacity: 0 }}
          transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          className="inline-block"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/**
 * 5b. Count-up stat (runs once when scrolled into view; immediate value under reduced motion).
 */
export function CountUpStat({
  target,
  suffix = '',
  decimals = 0,
  className,
}: {
  target: number;
  suffix?: string;
  decimals?: number;
  className?: string;
}) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = React.useState(target);

  React.useEffect(() => {
    if (!inView || prefersReduced) {
      return;
    }

    const durationMs = 850;
    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(target * eased);
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        setDisplay(target);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [inView, prefersReduced, target]);

  const effectiveDisplay = prefersReduced ? target : display;
  const formatted =
    decimals > 0
      ? effectiveDisplay.toFixed(decimals)
      : new Intl.NumberFormat('en-US').format(Math.round(effectiveDisplay));

  return (
    <span ref={ref} className={cn('font-lab', className)}>
      {formatted}
      {suffix}
    </span>
  );
}

/**
 * 7. Magnetic Wrapper for primary desktop CTA buttons (subtle pull toward pointer; off on touch / reduced motion).
 */
export function MagneticWrap({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const [offset, setOffset] = React.useState({ x: 0, y: 0 });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 8;
    const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 6;
    setOffset({ x: dx, y: dy });
  };

  return (
    <motion.div
      onMouseMove={handleMove}
      onMouseLeave={() => setOffset({ x: 0, y: 0 })}
      animate={{ x: offset.x, y: offset.y }}
      transition={{ type: 'spring', stiffness: 320, damping: 20, mass: 0.5 }}
      className={cn('inline-block', className)}
    >
      {children}
    </motion.div>
  );
}
