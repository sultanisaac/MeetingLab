'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Users, Clock, ArrowUpRight, Radio } from 'lucide-react';
import { formatIDR } from '@/domain/format';
import { SignalPulse } from './blueprint-signal';

export interface FloorplanRoomNode {
  id: string;
  slug: string;
  code: string;
  name: string;
  capacity: number;
  hourlyRateIdr: number;
  nextFreeSlot: string;
  zone: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const LIVE_TICKER_EVENTS = [
  { roomCode: 'MTG-KBS-03', text: 'Boardroom B booked 14:00–16:00 · Kebon Sirih' },
  { roomCode: 'MTG-KBS-02', text: 'Huddle Signal 4 booked 10:30–12:00 · Kebon Sirih' },
  { roomCode: 'MTG-KBS-04', text: 'Pitch Theater Meridian booked 13:00–15:00 · Kebon Sirih' },
  { roomCode: 'MTG-KBS-01', text: 'Focus Pod Alpha booked 15:00–16:00 · Kebon Sirih' },
  { roomCode: 'MTG-KBS-05', text: 'Boardroom A · Axis booked 11:00–12:30 · Kebon Sirih' },
];

/**
 * Interactive top-down architectural floorplan of MeetingLab Kebon Sirih Floor 9
 * styled in a crisp, bright light-mode drafting aesthetic to match the airy hero.
 */
export function LiveFloorplanHero({ rooms }: { rooms: FloorplanRoomNode[] }) {
  const prefersReduced = useReducedMotion();
  const [tickerIndex, setTickerIndex] = React.useState(0);
  const [hoveredCode, setHoveredCode] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (prefersReduced) return;
    const timer = setInterval(() => {
      setTickerIndex((prev) => (prev + 1) % LIVE_TICKER_EVENTS.length);
    }, 3400);
    return () => clearInterval(timer);
  }, [prefersReduced]);

  const activeEvent = LIVE_TICKER_EVENTS[tickerIndex];
  const focusedCode = hoveredCode ?? activeEvent.roomCode;
  const focusedRoom = rooms.find((r) => r.code === focusedCode) ?? rooms[0];

  return (
    <div className="relative rounded-[24px] border border-neutral-200 bg-neutral-0 p-4 shadow-[var(--shadow-floating)] sm:p-5">
      {/* Header Telemetry Bar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 pb-3">
        <div className="flex items-center gap-2">
          <SignalPulse size="sm" />
          <span className="font-lab text-xs font-bold uppercase tracking-wider text-navy-900">
            LIVE FLOORPLAN · KEBON SIRIH L9
          </span>
        </div>
        <span className="rounded-full bg-signal-100 px-2.5 py-0.5 font-lab text-[10px] font-bold text-ink">
          GEDUNG MERIDIAN AXIS · WIB
        </span>
      </div>

      {/* Bright Light-Mode Architectural SVG Floorplan */}
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[16px] border border-neutral-200 bg-cloud-50">
        <svg
          viewBox="0 0 100 100"
          className="h-full w-full"
          role="img"
          aria-label="Interactive MeetingLab Kebon Sirih Floor 9 Blueprint showing 5 bookable rooms"
        >
          <defs>
            <pattern id="fp-grid-light" width="5" height="5" patternUnits="userSpaceOnUse">
              <path
                d="M 5 0 L 0 0 0 5"
                fill="none"
                stroke="#CED4DA"
                strokeOpacity="0.65"
                strokeWidth="0.25"
              />
            </pattern>
          </defs>
          <rect x="0" y="0" width="100" height="100" fill="url(#fp-grid-light)" />

          {/* Floor perimeter & concierge corridor */}
          <rect
            x="2"
            y="3"
            width="96"
            height="94"
            rx="2"
            fill="none"
            stroke="#ADB5BD"
            strokeWidth="0.55"
            strokeDasharray="1.5 1"
          />
          <text
            x="50"
            y="47"
            textAnchor="middle"
            fill="#495057"
            fontSize="2.25"
            fontFamily="var(--font-geist-mono), monospace"
            letterSpacing="0.35"
          >
            CONCIERGE CORRIDOR · MAIL LAB · ESPRESSO BAR
          </text>

          {/* Interactive Room Polygons */}
          {rooms.map((room) => {
            const isSignalActive = room.code === activeEvent.roomCode;
            const isHovered = room.code === hoveredCode;
            const highlighted = isHovered || (!hoveredCode && isSignalActive);

            return (
              <g
                key={room.id}
                role="button"
                tabIndex={0}
                aria-label={`${room.name}, ${room.capacity} pax, next free slot ${room.nextFreeSlot}`}
                onMouseEnter={() => setHoveredCode(room.code)}
                onMouseLeave={() => setHoveredCode(null)}
                onFocus={() => setHoveredCode(room.code)}
                onBlur={() => setHoveredCode(null)}
                onClick={() => setHoveredCode(room.code)}
                className="cursor-pointer outline-none"
              >
                <motion.rect
                  x={room.x}
                  y={room.y}
                  width={room.w}
                  height={room.h}
                  rx="2.2"
                  fill={highlighted ? '#FFF4CC' : '#FFFFFF'}
                  stroke={highlighted ? '#E5AE0A' : '#CED4DA'}
                  strokeWidth={highlighted ? 0.95 : 0.6}
                  animate={{ fillOpacity: highlighted ? 1 : 0.96 }}
                  transition={{ duration: 0.22 }}
                />

                {/* Minimal architectural table outline */}
                <rect
                  x={room.x + room.w * 0.24}
                  y={room.y + room.h * 0.34}
                  width={room.w * 0.52}
                  height={room.h * 0.32}
                  rx="1.2"
                  fill={highlighted ? '#FDC417' : '#E9EBED'}
                  fillOpacity={highlighted ? 0.28 : 0.8}
                  stroke={highlighted ? '#E5AE0A' : '#ADB5BD'}
                  strokeWidth="0.35"
                />

                {/* Signal beacon dot */}
                <circle
                  cx={room.x + room.w - 3.2}
                  cy={room.y + 3.4}
                  r={highlighted ? 1.5 : 1.05}
                  fill={highlighted ? '#E5AE0A' : '#1F9D6B'}
                />

                {/* Room code */}
                <text
                  x={room.x + 2.4}
                  y={room.y + 5.2}
                  fill={highlighted ? '#0D1318' : '#325B71'}
                  fontSize="2.4"
                  fontWeight="700"
                  fontFamily="var(--font-geist-mono), monospace"
                >
                  {room.code}
                </text>

                {/* Room label & capacity */}
                <text
                  x={room.x + 2.4}
                  y={room.y + room.h - 3.2}
                  fill="#1A2732"
                  fontSize="2.45"
                  fontWeight="700"
                >
                  {room.name.split(' · ')[0]} · {room.capacity}p
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Focused Room Inspector Card (Light Surface) */}
      {focusedRoom ? (
        <div className="mt-3 flex flex-col justify-between gap-3 rounded-[14px] border border-neutral-200 bg-cloud-50 p-3.5 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="rounded bg-signal-100 px-1.5 py-0.5 font-lab text-[11px] font-bold text-ink">
                {focusedRoom.code}
              </span>
              <span className="truncate text-sm font-bold text-navy-900">
                {focusedRoom.name}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5 text-steel-600" />
                {focusedRoom.capacity} pax
              </span>
              <span className="inline-flex items-center gap-1 font-lab text-navy-900">
                <Clock className="h-3.5 w-3.5 text-steel-600" />
                Next free: {focusedRoom.nextFreeSlot}
              </span>
              <span className="font-lab font-bold text-navy-900">
                {formatIDR(focusedRoom.hourlyRateIdr)}/h
              </span>
            </div>
          </div>
          <Link
            href={`/book?room=${focusedRoom.id}`}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[8px] bg-signal-500 px-3.5 py-2 text-xs font-bold text-ink transition-colors hover:bg-signal-600"
          >
            Book slot
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : null}

      {/* Live Booking Signal Ticker */}
      <div className="mt-2.5 flex items-center gap-2 overflow-hidden rounded-[10px] border border-neutral-200 bg-neutral-0 px-3 py-2 text-xs text-slate-500">
        <Radio className="h-3.5 w-3.5 shrink-0 text-success" />
        <div className="relative h-4 flex-1 overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={activeEvent.text}
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -12, opacity: 0 }}
              transition={{ duration: 0.28 }}
              className="truncate font-lab text-[11px] font-medium text-navy-900"
            >
              {activeEvent.text}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
