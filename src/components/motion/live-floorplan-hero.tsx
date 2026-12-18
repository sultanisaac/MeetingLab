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
 * Interactive top-down architectural floorplan of MeetingLab Kebon Sirih Floor 9.
 * Rooms pulse gold as simulated live bookings arrive; hover/focus reveals capacity & next free WIB slot.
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
    <div className="relative rounded-[24px] border border-line-400/70 bg-navy-950/90 p-4 sm:p-5">
      {/* Header Telemetry Bar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line-400/40 pb-3">
        <div className="flex items-center gap-2">
          <SignalPulse size="sm" />
          <span className="font-lab text-xs font-semibold uppercase tracking-wider text-signal-500">
            LIVE FLOORPLAN · KEBON SIRIH L9
          </span>
        </div>
        <span className="font-lab text-[11px] text-neutral-300">
          GEDUNG MERIDIAN AXIS · WIB
        </span>
      </div>

      {/* Interactive Architectural SVG Floorplan */}
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[16px] border border-line-400/50 bg-navy-900">
        <svg
          viewBox="0 0 100 100"
          className="h-full w-full"
          role="img"
          aria-label="Interactive MeetingLab Kebon Sirih Floor 9 Blueprint showing 5 bookable rooms"
        >
          {/* Technical grid lines inside floorplan */}
          <defs>
            <pattern id="fp-grid" width="5" height="5" patternUnits="userSpaceOnUse">
              <path
                d="M 5 0 L 0 0 0 5"
                fill="none"
                stroke="#325B71"
                strokeOpacity="0.28"
                strokeWidth="0.25"
              />
            </pattern>
          </defs>
          <rect x="0" y="0" width="100" height="100" fill="url(#fp-grid)" />

          {/* Central corridor & lobby reception blueprint lines */}
          <rect
            x="2"
            y="3"
            width="96"
            height="94"
            rx="2"
            fill="none"
            stroke="#596772"
            strokeWidth="0.5"
            strokeDasharray="1.5 1"
          />
          <text
            x="50"
            y="47"
            textAnchor="middle"
            fill="#ADB5BD"
            fontSize="2.3"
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
                  fill={highlighted ? '#FDC417' : '#253746'}
                  fillOpacity={highlighted ? 0.22 : 0.9}
                  stroke={highlighted ? '#FDC417' : '#596772'}
                  strokeWidth={highlighted ? 0.9 : 0.55}
                  animate={{
                    fillOpacity: highlighted ? 0.24 : 0.9,
                  }}
                  transition={{ duration: 0.25 }}
                />

                {/* Minimal architectural table outline inside room */}
                <rect
                  x={room.x + room.w * 0.24}
                  y={room.y + room.h * 0.34}
                  width={room.w * 0.52}
                  height={room.h * 0.32}
                  rx="1.2"
                  fill="none"
                  stroke={highlighted ? '#FDC417' : '#385660'}
                  strokeOpacity={highlighted ? 0.8 : 0.7}
                  strokeWidth="0.4"
                />

                {/* Signal beacon dot */}
                <circle
                  cx={room.x + room.w - 3.2}
                  cy={room.y + 3.4}
                  r={highlighted ? 1.45 : 1}
                  fill={highlighted ? '#FDC417' : '#1F9D6B'}
                />

                {/* Room code */}
                <text
                  x={room.x + 2.4}
                  y={room.y + 5.2}
                  fill={highlighted ? '#FDC417' : '#E9EBED'}
                  fontSize="2.45"
                  fontWeight="700"
                  fontFamily="var(--font-geist-mono), monospace"
                >
                  {room.code}
                </text>

                {/* Room label & capacity */}
                <text
                  x={room.x + 2.4}
                  y={room.y + room.h - 3.2}
                  fill="#FAFAFA"
                  fontSize="2.5"
                  fontWeight="600"
                >
                  {room.name.split(' · ')[0]} · {room.capacity}p
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Focused Room Inspector Card */}
      {focusedRoom ? (
        <div className="mt-3 flex flex-col justify-between gap-3 rounded-[14px] border border-line-400/50 bg-navy-800/85 p-3.5 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-lab text-xs font-bold text-signal-500">
                {focusedRoom.code}
              </span>
              <span className="text-sm font-bold text-neutral-0 truncate">
                {focusedRoom.name}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-300">
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5 text-signal-500" />
                {focusedRoom.capacity} pax
              </span>
              <span className="inline-flex items-center gap-1 font-lab">
                <Clock className="h-3.5 w-3.5 text-signal-500" />
                Next free: {focusedRoom.nextFreeSlot}
              </span>
              <span className="font-lab text-neutral-200">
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
      <div className="mt-2.5 flex items-center gap-2 overflow-hidden rounded-[10px] border border-line-400/40 bg-navy-900/90 px-3 py-2 text-xs text-neutral-200">
        <Radio className="h-3.5 w-3.5 shrink-0 text-signal-500" />
        <div className="relative h-4 flex-1 overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={activeEvent.text}
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -12, opacity: 0 }}
              transition={{ duration: 0.28 }}
              className="truncate font-lab text-[11px] text-neutral-200"
            >
              {activeEvent.text}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

