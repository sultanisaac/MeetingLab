'use client';

import * as React from 'react';
import Link from 'next/link';
import { Calendar, Clock, ArrowRight, Users, MapPin } from 'lucide-react';
import { addDaysToDateWib, formatDateWibReadable, formatIDR, minutesToTime } from '@/domain/format';
import type { DailySlotCell } from '@/domain/availability';
import type { Location, Room } from '@/domain/schemas';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { SignalPulse } from '@/components/motion/blueprint-signal';

export function LiveAvailabilityWidget({
  rooms,
  locations,
  todayWib,
  initialDateWib,
  initialRoomId,
  initialSlots,
}: {
  rooms: Room[];
  locations: Location[];
  todayWib: string;
  initialDateWib?: string;
  initialRoomId: string;
  initialSlots: DailySlotCell[];
}) {
  const defaultDate = initialDateWib ?? todayWib;
  const [selectedRoomId, setSelectedRoomId] = React.useState(initialRoomId);
  const [selectedDate, setSelectedDate] = React.useState(defaultDate);
  const [slots, setSlots] = React.useState<DailySlotCell[]>(initialSlots);
  const [loading, setLoading] = React.useState(false);

  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) ?? rooms[0];
  const selectedLocation = locations.find((l) => l.id === selectedRoom?.locationId);

  const dateChoices = React.useMemo(
    () => [
      { value: todayWib, label: 'Today (WIB)' },
      { value: addDaysToDateWib(todayWib, 1), label: 'Tomorrow' },
      { value: addDaysToDateWib(todayWib, 2), label: formatDateWibReadable(addDaysToDateWib(todayWib, 2)).slice(0, 10) },
    ],
    [todayWib],
  );

  const loadAvailability = React.useCallback(
    async (nextRoomId: string, nextDate: string) => {
      setSelectedRoomId(nextRoomId);
      setSelectedDate(nextDate);
      if (nextRoomId === initialRoomId && nextDate === defaultDate) {
        setSlots(initialSlots);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(
          `/api/availability?roomId=${encodeURIComponent(nextRoomId)}&date=${encodeURIComponent(nextDate)}`,
        );
        const data = (await res.json()) as { slots?: DailySlotCell[] };
        if (data.slots) {
          setSlots(data.slots);
        }
      } finally {
        setLoading(false);
      }
    },
    [defaultDate, initialRoomId, initialSlots],
  );

  const availableCount = slots.filter((s) => s.status === 'available').length;

  return (
    <div className="rounded-[24px] border border-neutral-200 bg-neutral-0 p-5 sm:p-7">
      <div className="flex flex-col justify-between gap-4 border-b border-neutral-200 pb-5 lg:flex-row lg:items-end">
        <div>
          <div className="flex items-center gap-2">
            <SignalPulse size="sm" />
            <span className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
              REAL-TIME WIB AVAILABILITY
            </span>
          </div>
          <h3 className="mt-1.5 text-h3 text-navy-900">
            Inspect live open slots before you commit
          </h3>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2.5 lg:w-auto">
          <select
            aria-label="Choose meeting room"
            value={selectedRoomId}
            onChange={(e) => void loadAvailability(e.target.value, selectedDate)}
            className="h-10 w-full max-w-full rounded-[8px] border border-neutral-300 bg-neutral-0 px-3 text-sm font-semibold text-navy-900 focus-visible:outline-2 focus-visible:outline-signal-500 sm:w-auto"
          >
            {rooms.map((room) => {
              const loc = locations.find((l) => l.id === room.locationId);
              return (
                <option key={room.id} value={room.id}>
                  {room.code} · {room.name} ({loc?.shortName})
                </option>
              );
            })}
          </select>

          <div className="inline-flex rounded-[8px] border border-neutral-200 bg-mist-100 p-1">
            {dateChoices.map((d) => (
              <button
                key={d.value}
                type="button"
                onClick={() => void loadAvailability(selectedRoomId, d.value)}
                className={`rounded-[6px] px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  selectedDate === d.value
                    ? 'bg-navy-900 text-neutral-0'
                    : 'text-slate-500 hover:text-navy-900'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Selected Room Meta Bar */}
      {selectedRoom ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-cloud-50 px-4 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="font-lab font-bold text-navy-900">{selectedRoom.code}</span>
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <MapPin className="h-3.5 w-3.5 text-steel-600" />
              {selectedLocation?.name}
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <Users className="h-3.5 w-3.5 text-steel-600" />
              Up to {selectedRoom.capacity} pax
            </span>
            <span className="font-lab font-semibold text-navy-900">
              {formatIDR(selectedRoom.hourlyRateIdr)}/h{' '}
              <span className="text-xs font-normal text-steel-600">
                (Member {formatIDR(selectedRoom.memberHourlyRateIdr)}/h)
              </span>
            </span>
          </div>
          <Badge variant={availableCount > 0 ? 'signal' : 'neutral'}>
            {availableCount} h open on {selectedDate}
          </Badge>
        </div>
      ) : null}

      {/* 1-hour WIB Slot Grid */}
      <div className="mt-5">
        {loading ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
            {Array.from({ length: 12 }).map((_, idx) => (
              <Skeleton key={idx} className="h-12" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
            {slots.map((slot) => {
              const isOpen = slot.status === 'available';
              const rangeLabel = `${slot.slotKey} - ${minutesToTime(slot.endMinute)}`;
              if (isOpen) {
                return (
                  <Link
                    key={slot.slotKey}
                    href={`/book?room=${selectedRoom.id}&date=${selectedDate}&start=${slot.slotKey}`}
                    className="group flex flex-col items-center justify-center rounded-[10px] border border-neutral-200 bg-neutral-0 px-2.5 py-2.5 text-center transition-all hover:border-signal-500 hover:bg-signal-100"
                  >
                    <span className="whitespace-nowrap font-lab text-xs font-bold text-navy-900">
                      {rangeLabel}
                    </span>
                    <span className="mt-0.5 text-[10px] font-semibold text-success">
                      Open
                    </span>
                  </Link>
                );
              }
              return (
                <div
                  key={slot.slotKey}
                  aria-disabled="true"
                  className="flex flex-col items-center justify-center rounded-[10px] border border-neutral-200/70 bg-mist-100/80 px-2.5 py-2.5 text-center opacity-70"
                >
                  <span className="whitespace-nowrap font-lab text-xs font-medium text-neutral-500">
                    {rangeLabel}
                  </span>
                  <span className="mt-0.5 text-[10px] capitalize text-neutral-500">
                    {slot.status === 'held' ? 'Held' : slot.status}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Legend + CTA */}
      <div className="mt-5 flex flex-col items-start justify-between gap-3 border-t border-neutral-200 pt-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-success" />
            Available (click to book)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-neutral-400" />
            Booked / Past
          </span>
          <span className="inline-flex items-center gap-1.5 font-lab">
            <Clock className="h-3.5 w-3.5" />
            08:00–20:00 WIB
          </span>
        </div>

        <Button asChild size="sm">
          <Link href={`/book?room=${selectedRoom.id}&date=${selectedDate}`}>
            <Calendar className="h-3.5 w-3.5" />
            Open full 3-step booking
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
