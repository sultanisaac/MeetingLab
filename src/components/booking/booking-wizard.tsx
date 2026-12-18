'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Lock,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
  AlertTriangle,
} from 'lucide-react';
import {
  type DailySlotCell,
  validateContiguousSelection,
} from '@/domain/availability';
import { BOOKING_ADDONS, MAX_BOOKING_DAYS_AHEAD } from '@/domain/constants';
import {
  addDaysToDateWib,
  formatDateWibReadable,
  formatHours,
  formatIDR,
  formatTimeRangeWib,
  minutesToTime,
  timeToMinutes,
} from '@/domain/format';
import { calculateRoomBookingPrice } from '@/domain/pricing';
import type { Location, Room } from '@/domain/schemas';
import {
  acquireBookingHoldAction,
  createBookingCheckoutAction,
  releaseBookingHoldAction,
} from '@/server/actions/bookings';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FieldError, FieldLabel, Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { NumberRoll, SignalPulse, SlotLockCheck } from '@/components/motion/blueprint-signal';

export interface BookingTenantContext {
  userId: string;
  name: string;
  email: string;
  companyName: string | null;
  planName: string | null;
  isMember: boolean;
  remainingQuotaHours: number;
  includedQuotaHours: number;
}

export function BookingWizard({
  locations,
  rooms,
  todayWib,
  initialLocationId,
  initialRoomId,
  initialDateWib,
  initialStartSlot,
  tenant,
  paymentFailedBanner = false,
}: {
  locations: Location[];
  rooms: Room[];
  todayWib: string;
  initialLocationId: string;
  initialRoomId: string;
  initialDateWib: string;
  initialStartSlot?: string;
  tenant: BookingTenantContext | null;
  paymentFailedBanner?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();

  // Stable per-browser-tab client key for anonymous slot holds
  const [clientKey] = React.useState(
    () =>
      tenant?.userId ??
      `anon-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`,
  );

  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [locationId, setLocationId] = React.useState(initialLocationId);
  const [roomId, setRoomId] = React.useState(initialRoomId);
  const [dateWib, setDateWib] = React.useState(initialDateWib);

  const [slots, setSlots] = React.useState<DailySlotCell[]>([]);
  const [loadingSlots, setLoadingSlots] = React.useState(true);
  const [selectedMinutes, setSelectedMinutes] = React.useState<number[]>([]);
  const [dragAnchor, setDragAnchor] = React.useState<number | null>(null);

  // Step 2: Details & Add-ons
  const [title, setTitle] = React.useState('Client Strategy Session');
  const [attendees, setAttendees] = React.useState(() => {
    const initRoom = rooms.find((r) => r.id === initialRoomId) ?? rooms[0];
    return Math.min(4, initRoom?.capacity ?? 2);
  });
  const [bookerName, setBookerName] = React.useState(tenant?.name ?? '');
  const [bookerEmail, setBookerEmail] = React.useState(tenant?.email ?? '');
  const [guestEmailsRaw, setGuestEmailsRaw] = React.useState('');
  const [selectedAddOns, setSelectedAddOns] = React.useState<string[]>([]);
  const [applyQuota, setApplyQuota] = React.useState<boolean>(
    Boolean(tenant?.isMember && tenant.remainingQuotaHours >= 0.5),
  );
  const [formError, setFormError] = React.useState<string | null>(
    paymentFailedBanner
      ? 'Your previous payment did not complete and the slot hold was released. You can select slots again below.'
      : null,
  );

  // Step 3: Hold state + countdown
  const [holdId, setHoldId] = React.useState<string | null>(null);
  const [holdExpiresAt, setHoldExpiresAt] = React.useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = React.useState<number>(0);
  const [acquiringHold, setAcquiringHold] = React.useState(false);
  const [submittingCheckout, setSubmittingCheckout] = React.useState(false);

  const locationRooms = React.useMemo(
    () => rooms.filter((r) => r.locationId === locationId && r.active),
    [rooms, locationId],
  );
  const selectedRoom =
    rooms.find((r) => r.id === roomId) ?? locationRooms[0] ?? rooms[0];
  const selectedLocation =
    locations.find((l) => l.id === selectedRoom?.locationId) ?? locations[0];

  // Next 30 WIB dates for horizontal mobile/desktop day scroller
  const dateStrip = React.useMemo(() => {
    return Array.from({ length: MAX_BOOKING_DAYS_AHEAD }, (_, i) => {
      const d = addDaysToDateWib(todayWib, i);
      const readable = formatDateWibReadable(d); // e.g. "Fri, 18 Dec 2026"
      const [weekdayPart, rest] = readable.split(', ');
      const [dayNum, monthName] = (rest ?? '').split(' ');
      return {
        dateWib: d,
        weekday: i === 0 ? 'Today' : weekdayPart,
        dayNum: dayNum ?? d.slice(-2),
        monthName: monthName ?? '',
      };
    });
  }, [todayWib]);

  // Fetch live WIB availability whenever roomId or dateWib changes
  const fetchAvailability = React.useCallback(
    async (targetRoomId = selectedRoom?.id, targetDate = dateWib, applyInitialPreselect = false) => {
      if (!targetRoomId) return;
      setLoadingSlots(true);
      try {
        const res = await fetch(
          `/api/availability?roomId=${encodeURIComponent(targetRoomId)}&date=${encodeURIComponent(targetDate)}`,
          { cache: 'no-store' },
        );
        const data = (await res.json()) as { slots?: DailySlotCell[] };
        if (data.slots) {
          setSlots(data.slots);
          if (applyInitialPreselect && initialStartSlot) {
            try {
              const startMin = timeToMinutes(initialStartSlot);
              const s1 = data.slots.find(
                (s) => s.startMinute === startMin && s.status === 'available',
              );
              const s2 = data.slots.find(
                (s) => s.startMinute === startMin + 30 && s.status === 'available',
              );
              if (s1 && s2) {
                setSelectedMinutes((prev) => (prev.length === 0 ? [startMin, startMin + 30] : prev));
              }
            } catch {
              // ignore invalid start param
            }
          }
        }
      } finally {
        setLoadingSlots(false);
      }
    },
    [selectedRoom?.id, dateWib, initialStartSlot],
  );

  // Initial availability fetch on mount (inside async callback, avoiding synchronous setState in effect)
  React.useEffect(() => {
    let active = true;
    fetch(
      `/api/availability?roomId=${encodeURIComponent(initialRoomId)}&date=${encodeURIComponent(initialDateWib)}`,
      { cache: 'no-store' },
    )
      .then((res) => res.json())
      .then((data: { slots?: DailySlotCell[] }) => {
        if (!active || !data.slots) return;
        setSlots(data.slots);
        setLoadingSlots(false);
        if (initialStartSlot) {
          try {
            const startMin = timeToMinutes(initialStartSlot);
            const s1 = data.slots.find((s) => s.startMinute === startMin && s.status === 'available');
            const s2 = data.slots.find(
              (s) => s.startMinute === startMin + 30 && s.status === 'available',
            );
            if (s1 && s2) {
              setSelectedMinutes([startMin, startMin + 30]);
            }
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        if (active) setLoadingSlots(false);
      });
    return () => {
      active = false;
    };
  }, [initialRoomId, initialDateWib, initialStartSlot]);

  // Pointer up global handler for drag selection
  React.useEffect(() => {
    const endDrag = () => setDragAnchor(null);
    window.addEventListener('pointerup', endDrag);
    return () => window.removeEventListener('pointerup', endDrag);
  }, []);

  // Live 10-minute hold countdown (updates strictly inside interval callback)
  React.useEffect(() => {
    if (!holdExpiresAt) {
      return;
    }

    const interval = setInterval(() => {
      const diff = Math.max(0, Math.floor((new Date(holdExpiresAt).getTime() - Date.now()) / 1000));
      setRemainingSeconds(diff);
      if (diff === 0 && step === 3) {
        setHoldId(null);
        setHoldExpiresAt(null);
        setStep(1);
        setFormError('Your 10-minute slot hold expired. Please re-select your slots.');
        void fetchAvailability();
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [holdExpiresAt, step, fetchAvailability]);

  const selectRangeBetween = (a: number, b: number) => {
    const low = Math.min(a, b);
    const high = Math.max(a, b);
    const range: number[] = [];
    for (let m = low; m <= high; m += 30) {
      const cell = slots.find((s) => s.startMinute === m);
      if (!cell || cell.status !== 'available') {
        return; // stop if range hits an unavailable slot
      }
      range.push(m);
    }
    // If single 30-min slot clicked and next slot is available, auto-expand to 1h minimum
    if (range.length === 1) {
      const nextCell = slots.find((s) => s.startMinute === range[0] + 30);
      if (nextCell && nextCell.status === 'available') {
        range.push(range[0] + 30);
      }
    }
    setSelectedMinutes(range);
    setFormError(null);
  };

  const handleSlotPointerDown = (slot: DailySlotCell) => {
    if (slot.status !== 'available') return;

    // If user clicks an adjacent open slot to extend current contiguous selection
    if (selectedMinutes.length >= 2) {
      const sorted = [...selectedMinutes].sort((x, y) => x - y);
      const minSel = sorted[0];
      const maxSel = sorted[sorted.length - 1];

      if (slot.startMinute > maxSel) {
        selectRangeBetween(minSel, slot.startMinute);
        setDragAnchor(minSel);
        return;
      }
      if (slot.startMinute === maxSel && sorted.length > 2) {
        // Shrink by 30m from end
        setSelectedMinutes(sorted.slice(0, -1));
        return;
      }
    }

    setDragAnchor(slot.startMinute);
    selectRangeBetween(slot.startMinute, slot.startMinute);
  };

  const handleSlotPointerEnter = (slot: DailySlotCell) => {
    if (dragAnchor === null || slot.status !== 'available') return;
    selectRangeBetween(dragAnchor, slot.startMinute);
  };

  const selectionValidation = React.useMemo(
    () => validateContiguousSelection(selectedMinutes, slots),
    [selectedMinutes, slots],
  );

  const durationMinutes = selectionValidation.valid ? selectionValidation.durationMinutes ?? 0 : 0;
  const durationHours = durationMinutes / 60;

  const priceBreakdown = React.useMemo(() => {
    if (!selectedRoom || durationMinutes < 60) return null;
    return calculateRoomBookingPrice({
      hourlyRateIdr: selectedRoom.hourlyRateIdr,
      durationMinutes,
      attendees,
      isMember: Boolean(tenant?.isMember),
      requestedQuotaHours: applyQuota ? durationHours : 0,
      availableQuotaHours: tenant?.remainingQuotaHours ?? 0,
      addOns: selectedAddOns.map((addOnId) => ({ addOnId })),
    });
  }, [selectedRoom, durationMinutes, attendees, tenant, applyQuota, durationHours, selectedAddOns]);

  const handleLocationSwitch = (newLocId: string) => {
    setLocationId(newLocId);
    const firstRoom = rooms.find((r) => r.locationId === newLocId && r.active);
    if (firstRoom) {
      setRoomId(firstRoom.id);
      if (attendees > firstRoom.capacity) setAttendees(firstRoom.capacity);
      void fetchAvailability(firstRoom.id, dateWib);
    }
    setSelectedMinutes([]);
  };

  const handleRoomSwitch = (newRoomId: string) => {
    setRoomId(newRoomId);
    const nextRoom = rooms.find((r) => r.id === newRoomId);
    if (nextRoom && attendees > nextRoom.capacity) setAttendees(nextRoom.capacity);
    setSelectedMinutes([]);
    void fetchAvailability(newRoomId, dateWib);
  };

  const handleDateSwitch = (newDate: string) => {
    setDateWib(newDate);
    setSelectedMinutes([]);
    void fetchAvailability(selectedRoom?.id, newDate);
  };

  const toggleAddOn = (id: string) => {
    setSelectedAddOns((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const goToStep2 = () => {
    if (!selectionValidation.valid) {
      setFormError(selectionValidation.reason ?? 'Select at least 1 contiguous hour.');
      return;
    }
    setFormError(null);
    setStep(2);
  };

  const goToStep3WithHold = async () => {
    setFormError(null);
    if (!selectionValidation.valid || !selectedRoom) {
      setFormError('Select valid contiguous slots first.');
      setStep(1);
      return;
    }
    if (title.trim().length < 2) {
      setFormError('Enter a meeting title (at least 2 characters).');
      return;
    }
    if (bookerName.trim().length < 2 || !bookerEmail.includes('@')) {
      setFormError('Enter a valid contact name and email address.');
      return;
    }

    // Validate guest emails if provided
    const parsedGuests = guestEmailsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const invalidGuest = parsedGuests.find((e) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
    if (invalidGuest) {
      setFormError(`Invalid guest email address: ${invalidGuest}`);
      return;
    }

    setAcquiringHold(true);
    try {
      const res = await acquireBookingHoldAction({
        roomId: selectedRoom.id,
        dateWib,
        selectedStartMinutes: selectedMinutes,
        clientKey,
        previousHoldId: holdId,
      });

      if (!res.ok || !res.holdId || !res.expiresAt) {
        setFormError(res.error ?? 'Could not hold slots.');
        toast({
          title: 'Slot unavailable',
          description: res.error ?? 'Another user locked one of these slots.',
          variant: 'danger',
        });
        await fetchAvailability();
        setStep(1);
        return;
      }

      setHoldId(res.holdId);
      setHoldExpiresAt(res.expiresAt);
      setRemainingSeconds(
        Math.max(0, Math.floor((new Date(res.expiresAt).getTime() - Date.now()) / 1000)),
      );
      setStep(3);
      toast({
        title: 'Slots locked for 10 minutes',
        description: `${formatTimeRangeWib(selectionValidation.startMinute!, selectionValidation.endMinute!)} reserved while you check out.`,
        variant: 'default',
      });
    } finally {
      setAcquiringHold(false);
    }
  };

  const releaseHoldAndGoBack = async (targetStep: 1 | 2) => {
    if (holdId) {
      await releaseBookingHoldAction(holdId);
      setHoldId(null);
      setHoldExpiresAt(null);
    }
    setStep(targetStep);
    if (targetStep === 1) {
      await fetchAvailability();
    }
  };

  const handleConfirmAndPay = async () => {
    if (!holdId || !selectedRoom || !selectionValidation.valid) {
      setFormError('Hold expired. Please select your slots again.');
      setStep(1);
      return;
    }

    const parsedGuests = guestEmailsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setSubmittingCheckout(true);
    setFormError(null);
    try {
      const res = await createBookingCheckoutAction({
        holdId,
        roomId: selectedRoom.id,
        dateWib,
        startMinute: selectionValidation.startMinute!,
        endMinute: selectionValidation.endMinute!,
        title: title.trim(),
        attendees,
        bookerName: bookerName.trim(),
        bookerEmail: bookerEmail.trim(),
        guestEmails: parsedGuests,
        addOnIds: selectedAddOns,
        applyQuota,
        clientKey,
      });

      if (!res.ok || !res.redirectUrl) {
        setFormError(res.error ?? 'Booking could not be completed.');
        toast({
          title: 'Checkout failed',
          description: res.error ?? 'Please try again.',
          variant: 'danger',
        });
        return;
      }

      router.push(res.redirectUrl);
    } finally {
      setSubmittingCheckout(false);
    }
  };

  const countdownLabel = `${String(Math.floor(remainingSeconds / 60)).padStart(2, '0')}:${String(
    remainingSeconds % 60,
  ).padStart(2, '0')}`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Stepper Header */}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <span className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
            INSTANT MEETING ROOM BOOKING · WIB (UTC+7)
          </span>
          <h1 className="mt-1 text-h2 text-navy-900">Reserve your Central Jakarta room</h1>
        </div>

        <ol className="flex items-center gap-2 text-xs font-semibold">
          {[
            { num: 1, label: 'Select slots' },
            { num: 2, label: 'Details & quota' },
            { num: 3, label: 'Review & pay' },
          ].map((item) => {
            const active = step === item.num;
            const completed = step > item.num;
            return (
              <li
                key={item.num}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 transition-colors ${
                  active
                    ? 'border-signal-500 bg-navy-900 text-neutral-0'
                    : completed
                      ? 'border-success/40 bg-success/10 text-success'
                      : 'border-neutral-200 bg-neutral-0 text-neutral-500'
                }`}
              >
                <span
                  className={`flex h-4.5 w-4.5 items-center justify-center rounded-full font-lab text-[10px] font-bold ${
                    active
                      ? 'bg-signal-500 text-ink'
                      : completed
                        ? 'bg-success text-neutral-0'
                        : 'bg-mist-100 text-neutral-600'
                  }`}
                >
                  {completed ? <Check className="h-3 w-3" /> : item.num}
                </span>
                <span className="hidden sm:inline">{item.label}</span>
              </li>
            );
          })}
        </ol>
      </div>

      {formError ? (
        <div
          role="alert"
          className="mb-6 flex items-start gap-2.5 rounded-[14px] border border-danger/40 bg-danger/10 px-4 py-3 text-sm font-medium text-danger"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{formError}</span>
        </div>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-12">
        {/* MAIN STEP CONTENT */}
        <div className="lg:col-span-8">
          <AnimatePresence mode="wait">
            {/* STEP 1: LOCATION, ROOM, DATE, 30-MIN SLOT GRID */}
            {step === 1 ? (
              <motion.div
                key="step-1"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="space-y-6"
              >
                {/* Location & Room Selector */}
                <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-5 sm:p-6">
                  <h2 className="text-base font-bold text-navy-900">1. Choose hub & room</h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {locations.map((loc) => {
                      const active = loc.id === locationId;
                      return (
                        <button
                          key={loc.id}
                          type="button"
                          onClick={() => handleLocationSwitch(loc.id)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                            active
                              ? 'border-navy-900 bg-navy-900 text-neutral-0'
                              : 'border-neutral-200 bg-cloud-50 text-navy-900 hover:bg-mist-100'
                          }`}
                        >
                          <MapPin className={`h-3.5 w-3.5 ${active ? 'text-signal-500' : 'text-steel-600'}`} />
                          {loc.shortName}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    {locationRooms.map((room) => {
                      const active = room.id === selectedRoom?.id;
                      return (
                        <button
                          key={room.id}
                          type="button"
                          onClick={() => handleRoomSwitch(room.id)}
                          data-testid={`room-option-${room.id}`}
                          className={`flex items-start justify-between gap-3 rounded-[14px] border p-3.5 text-left transition-all cursor-pointer ${
                            active
                              ? 'border-signal-500 bg-signal-100/60 ring-1 ring-signal-500'
                              : 'border-neutral-200 bg-neutral-0 hover:border-navy-700'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="font-lab text-[11px] font-bold text-steel-600">
                              {room.code}
                            </span>
                            <p className="truncate text-sm font-bold text-navy-900">{room.name}</p>
                            <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                              <Users className="h-3 w-3" /> {room.capacity} pax
                            </p>
                          </div>
                          <div className="shrink-0 text-right font-lab">
                            <p className="text-xs font-bold text-navy-900">
                              {formatIDR(
                                tenant?.isMember ? room.memberHourlyRateIdr : room.hourlyRateIdr,
                              )}
                              /h
                            </p>
                            {tenant?.isMember ? (
                              <span className="text-[10px] font-semibold text-success">
                                Member -20%
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-500">Standard</span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Date Scroller (next 30 WIB days, mobile horizontal scroll) */}
                <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-navy-900">
                      2. Pick date (next 30 days, WIB)
                    </h2>
                    <input
                      type="date"
                      aria-label="Jump to date"
                      min={todayWib}
                      max={addDaysToDateWib(todayWib, MAX_BOOKING_DAYS_AHEAD - 1)}
                      value={dateWib}
                      onChange={(e) => e.target.value && handleDateSwitch(e.target.value)}
                      className="h-9 rounded-[8px] border border-neutral-300 bg-cloud-50 px-2.5 font-lab text-xs font-semibold text-navy-900"
                    />
                  </div>

                  <div className="mt-3 flex gap-2 overflow-x-auto pb-2">
                    {dateStrip.map((d) => {
                      const active = d.dateWib === dateWib;
                      return (
                        <button
                          key={d.dateWib}
                          type="button"
                          onClick={() => handleDateSwitch(d.dateWib)}
                          data-testid={`date-pill-${d.dateWib}`}
                          className={`flex min-w-[70px] shrink-0 flex-col items-center rounded-[12px] border px-3 py-2.5 transition-colors cursor-pointer ${
                            active
                              ? 'border-signal-500 bg-navy-900 text-neutral-0'
                              : 'border-neutral-200 bg-cloud-50 text-navy-900 hover:bg-mist-100'
                          }`}
                        >
                          <span
                            className={`text-[10px] font-semibold uppercase ${
                              active ? 'text-signal-500' : 'text-slate-500'
                            }`}
                          >
                            {d.weekday}
                          </span>
                          <span className="mt-0.5 font-lab text-base font-extrabold">
                            {d.dayNum}
                          </span>
                          <span className={`text-[10px] ${active ? 'text-neutral-300' : 'text-neutral-500'}`}>
                            {d.monthName}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Hourly 30-Minute WIB Slot Grid (Click or Drag) */}
                <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-navy-900">
                        3. Select contiguous time slots (min. 1 hour)
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Click or drag across 30-minute WIB slots (08:00–20:00). Selecting a start
                        slot automatically picks 1 hour; click a later slot to extend.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void fetchAvailability()}
                      className="inline-flex items-center gap-1 rounded-[8px] border border-neutral-200 px-2.5 py-1.5 text-xs font-semibold text-steel-600 hover:bg-cloud-50 cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Refresh
                    </button>
                  </div>

                  {loadingSlots ? (
                    <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                      {Array.from({ length: 24 }).map((_, i) => (
                        <Skeleton key={i} className="h-12" />
                      ))}
                    </div>
                  ) : (
                    <div
                      className="mt-4 grid select-none grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6"
                      role="grid"
                      aria-label="Hourly 30-minute WIB booking slots"
                    >
                      {slots.map((slot) => {
                        const isSelected = selectedMinutes.includes(slot.startMinute);
                        const isAvailable = slot.status === 'available';

                        return (
                          <button
                            key={slot.slotKey}
                            type="button"
                            disabled={!isAvailable}
                            data-testid={`slot-${slot.slotKey}`}
                            data-slot-status={isSelected ? 'selected' : slot.status}
                            onPointerDown={() => handleSlotPointerDown(slot)}
                            onPointerEnter={() => handleSlotPointerEnter(slot)}
                            className={`relative flex min-h-[52px] flex-col items-center justify-center rounded-[10px] border px-2 py-2 transition-all ${
                              isSelected
                                ? 'border-signal-600 bg-signal-500 text-ink shadow-xs cursor-pointer'
                                : isAvailable
                                  ? 'border-neutral-200 bg-neutral-0 text-navy-900 hover:border-signal-500 hover:bg-signal-100/70 cursor-pointer'
                                  : slot.status === 'held'
                                    ? 'border-signal-600/40 bg-signal-100/40 text-navy-900/60 cursor-not-allowed'
                                    : 'border-neutral-200/70 bg-mist-100 text-neutral-400 cursor-not-allowed'
                            }`}
                          >
                            <div className="flex items-center gap-1">
                              <span className="font-lab text-xs font-bold">{slot.slotKey}</span>
                              {isSelected ? <SlotLockCheck locked /> : null}
                            </div>
                            <span
                              className={`mt-0.5 text-[10px] font-semibold ${
                                isSelected
                                  ? 'text-ink'
                                  : isAvailable
                                    ? 'text-success'
                                    : slot.status === 'held'
                                      ? 'text-navy-900'
                                      : 'text-neutral-500'
                              }`}
                            >
                              {isSelected
                                ? 'Selected'
                                : isAvailable
                                  ? 'Open'
                                  : slot.status === 'held'
                                    ? 'Held'
                                    : slot.status === 'blocked'
                                      ? 'Maint.'
                                      : slot.status === 'past'
                                        ? 'Past'
                                        : 'Booked'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Legend */}
                  <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-neutral-200 pt-3.5 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded border border-signal-600 bg-signal-500" />
                      Your selection
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded border border-neutral-300 bg-neutral-0" />
                      Available
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded bg-signal-100 border border-signal-600/40" />
                      Held (10m checkout lock)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded bg-mist-100 border border-neutral-300" />
                      Booked / Past
                    </span>
                  </div>

                  <div className="mt-5 flex justify-end">
                    <Button
                      type="button"
                      size="lg"
                      disabled={!selectionValidation.valid}
                      onClick={goToStep2}
                      data-testid="booking-next-step2"
                    >
                      Continue to details
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </motion.div>
            ) : null}

            {/* STEP 2: DETAILS, ADD-ONS, TENANT QUOTA */}
            {step === 2 ? (
              <motion.div
                key="step-2"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="space-y-6"
              >
                {/* Tenant Quota Card (only when logged in with active plan) */}
                {tenant?.isMember ? (
                  <div className="rounded-[22px] border border-signal-500/60 bg-navy-800 p-5 text-neutral-0 sm:p-6">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div>
                        <div className="flex items-center gap-2">
                          <Badge variant="signalDark">{tenant.planName} Plan</Badge>
                          <span className="font-lab text-xs text-neutral-300">
                            {tenant.companyName}
                          </span>
                        </div>
                        <p className="mt-2 text-base font-bold text-neutral-0">
                          Use included hours:{' '}
                          <span className="font-lab text-signal-500">
                            {formatHours(tenant.remainingQuotaHours)} left this month
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-neutral-300">
                          Toggle on to apply up to {formatHours(Math.min(durationHours, tenant.remainingQuotaHours))}{' '}
                          toward this session. Extra hours automatically get 20% member pricing.
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-lab text-xs font-semibold text-neutral-200">
                          {applyQuota ? 'Applying quota' : 'Pay member rate'}
                        </span>
                        <Switch
                          checked={applyQuota}
                          onCheckedChange={setApplyQuota}
                          disabled={tenant.remainingQuotaHours < 0.5}
                          aria-label="Apply included Virtual Office meeting hours"
                          data-testid="toggle-apply-quota"
                        />
                      </div>
                    </div>
                  </div>
                ) : null}

                {/* Meeting Details Form */}
                <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-5 sm:p-6 space-y-4">
                  <h2 className="text-base font-bold text-navy-900">Meeting details</h2>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <FieldLabel htmlFor="booking-title">Meeting title</FieldLabel>
                      <Input
                        id="booking-title"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Q4 Board & Investor Sync"
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="booking-attendees">
                        Attendees (max {selectedRoom?.capacity})
                      </FieldLabel>
                      <Input
                        id="booking-attendees"
                        type="number"
                        min={1}
                        max={selectedRoom?.capacity ?? 40}
                        value={attendees}
                        onChange={(e) =>
                          setAttendees(
                            Math.max(
                              1,
                              Math.min(selectedRoom?.capacity ?? 40, Number(e.target.value) || 1),
                            ),
                          )
                        }
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <FieldLabel htmlFor="booking-name">Your full name</FieldLabel>
                      <Input
                        id="booking-name"
                        value={bookerName}
                        onChange={(e) => setBookerName(e.target.value)}
                        placeholder="Dimas Pratama"
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="booking-email">Confirmation & receipt email</FieldLabel>
                      <Input
                        id="booking-email"
                        type="email"
                        value={bookerEmail}
                        onChange={(e) => setBookerEmail(e.target.value)}
                        placeholder="dimas@company.co.id"
                      />
                    </div>
                  </div>

                  <div>
                    <FieldLabel htmlFor="booking-guests">
                      Guest emails for calendar invite (optional, comma-separated)
                    </FieldLabel>
                    <Input
                      id="booking-guests"
                      value={guestEmailsRaw}
                      onChange={(e) => setGuestEmailsRaw(e.target.value)}
                      placeholder="partner@client.id, finance@company.id"
                    />
                  </div>
                </div>

                {/* Add-ons */}
                <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-5 sm:p-6">
                  <h2 className="text-base font-bold text-navy-900">Optional room add-ons</h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Pre-staged by our concierge before your meeting starts.
                  </p>

                  <div className="mt-4 space-y-2.5">
                    {BOOKING_ADDONS.map((addon) => {
                      const checked = selectedAddOns.includes(addon.id);
                      const lineTotal =
                        addon.unit === 'per_pax' ? addon.priceIdr * attendees : addon.priceIdr;
                      return (
                        <button
                          key={addon.id}
                          type="button"
                          onClick={() => toggleAddOn(addon.id)}
                          aria-pressed={checked}
                          className={`flex w-full items-start justify-between gap-4 rounded-[14px] border p-4 text-left transition-colors cursor-pointer ${
                            checked
                              ? 'border-signal-500 bg-signal-100/50'
                              : 'border-neutral-200 bg-neutral-0 hover:bg-cloud-50'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <span
                              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border ${
                                checked
                                  ? 'border-signal-600 bg-signal-500 text-ink'
                                  : 'border-neutral-300 bg-neutral-0'
                              }`}
                            >
                              {checked ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : null}
                            </span>
                            <div>
                              <p className="text-sm font-bold text-navy-900">{addon.name}</p>
                              <p className="text-xs text-slate-500">{addon.description}</p>
                            </div>
                          </div>
                          <div className="shrink-0 text-right font-lab">
                            <p className="text-xs font-bold text-navy-900">{formatIDR(lineTotal)}</p>
                            <p className="text-[10px] text-slate-500">
                              {addon.unit === 'per_pax'
                                ? `${formatIDR(addon.priceIdr)} × ${attendees} pax`
                                : 'Flat session fee'}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-6 flex items-center justify-between">
                    <Button type="button" variant="outline" onClick={() => setStep(1)}>
                      <ArrowLeft className="h-4 w-4" />
                      Back to slots
                    </Button>
                    <Button
                      type="button"
                      size="lg"
                      disabled={acquiringHold}
                      onClick={() => void goToStep3WithHold()}
                      data-testid="booking-lock-step3"
                    >
                      <Lock className="h-4 w-4" />
                      {acquiringHold ? 'Locking slots…' : 'Lock slots & review'}
                    </Button>
                  </div>
                </div>
              </motion.div>
            ) : null}

            {/* STEP 3: REVIEW, 10-MINUTE HOLD TIMER & PAYMENT */}
            {step === 3 && priceBreakdown ? (
              <motion.div
                key="step-3"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="space-y-5"
              >
                {/* Live 10-minute Hold Banner */}
                <div
                  data-testid="hold-countdown-banner"
                  className="flex flex-col justify-between gap-3 rounded-[20px] border border-signal-500 bg-navy-900 p-5 text-neutral-0 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-3">
                    <SignalPulse size="md" />
                    <div>
                      <p className="text-sm font-bold text-neutral-0">
                        Slots locked exclusively for you
                      </p>
                      <p className="text-xs text-neutral-300">
                        No other customer can reserve {selectedRoom?.code} during this checkout window.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 rounded-[10px] border border-signal-500/40 bg-navy-950 px-3.5 py-2">
                    <Clock className="h-4 w-4 text-signal-500" />
                    <span className="font-lab text-lg font-extrabold text-signal-500">
                      {countdownLabel}
                    </span>
                  </div>
                </div>

                {/* Full Review Summary */}
                <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-6">
                  <h2 className="text-lg font-bold text-navy-900">Review reservation & invoice</h2>

                  <dl className="mt-4 grid gap-3 rounded-[16px] bg-cloud-50 p-4 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="font-lab text-[11px] uppercase text-slate-500">Room & Hub</dt>
                      <dd className="mt-0.5 font-bold text-navy-900">
                        {selectedRoom?.name} ({selectedRoom?.code})
                      </dd>
                      <dd className="text-xs text-slate-500">{selectedLocation?.name}</dd>
                    </div>
                    <div>
                      <dt className="font-lab text-[11px] uppercase text-slate-500">Schedule (WIB)</dt>
                      <dd className="mt-0.5 font-lab font-bold text-navy-900">
                        {formatDateWibReadable(dateWib)}
                      </dd>
                      <dd className="font-lab text-xs text-steel-600">
                        {formatTimeRangeWib(
                          selectionValidation.startMinute!,
                          selectionValidation.endMinute!,
                        )}{' '}
                        ({formatHours(durationHours)})
                      </dd>
                    </div>
                    <div>
                      <dt className="font-lab text-[11px] uppercase text-slate-500">Meeting</dt>
                      <dd className="mt-0.5 font-semibold text-navy-900">{title}</dd>
                      <dd className="text-xs text-slate-500">{attendees} attendees</dd>
                    </div>
                    <div>
                      <dt className="font-lab text-[11px] uppercase text-slate-500">Booker</dt>
                      <dd className="mt-0.5 font-semibold text-navy-900">{bookerName}</dd>
                      <dd className="text-xs text-slate-500">{bookerEmail}</dd>
                    </div>
                  </dl>

                  {/* Line-by-line Pricing Table */}
                  <div className="mt-5 space-y-2.5 border-t border-neutral-200 pt-4 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500">
                        Room base ({formatHours(priceBreakdown.durationHours)} ×{' '}
                        {formatIDR(priceBreakdown.standardHourlyRateIdr)}/h)
                      </span>
                      <span className="font-lab font-semibold text-navy-900">
                        {formatIDR(priceBreakdown.roomBaseSubtotalIdr)}
                      </span>
                    </div>

                    {priceBreakdown.memberDiscountIdr > 0 ? (
                      <div className="flex justify-between text-success">
                        <span>Virtual Office Member Rate (-20%)</span>
                        <span className="font-lab font-semibold">
                          -{formatIDR(priceBreakdown.memberDiscountIdr)}
                        </span>
                      </div>
                    ) : null}

                    {priceBreakdown.quotaDiscountIdr > 0 ? (
                      <div className="flex justify-between text-success">
                        <span>
                          Included Plan Quota ({formatHours(priceBreakdown.quotaHoursApplied)})
                        </span>
                        <span className="font-lab font-semibold">
                          -{formatIDR(priceBreakdown.quotaDiscountIdr)}
                        </span>
                      </div>
                    ) : null}

                    {priceBreakdown.addOnLines.map((line) => (
                      <div key={line.addOnId} className="flex justify-between">
                        <span className="text-slate-500">
                          {line.name} (×{line.quantity})
                        </span>
                        <span className="font-lab font-semibold text-navy-900">
                          {formatIDR(line.totalIdr)}
                        </span>
                      </div>
                    ))}

                    <div className="flex justify-between border-t border-neutral-200 pt-2.5">
                      <span className="text-slate-500">Subtotal before tax</span>
                      <span className="font-lab font-semibold text-navy-900">
                        {formatIDR(priceBreakdown.subtotalBeforeTaxIdr)}
                      </span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-slate-500">
                        PPN ({Math.round(priceBreakdown.ppnRate * 100)}%)
                      </span>
                      <span className="font-lab font-semibold text-navy-900">
                        {formatIDR(priceBreakdown.taxIdr)}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between border-t border-neutral-200 pt-3">
                      <span className="text-base font-bold text-navy-900">Total due now</span>
                      <span
                        data-testid="booking-total-idr"
                        className="font-lab text-2xl font-extrabold text-navy-900"
                      >
                        {formatIDR(priceBreakdown.totalIdr)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={submittingCheckout}
                      onClick={() => void releaseHoldAndGoBack(2)}
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Release hold & edit
                    </Button>

                    <Button
                      type="button"
                      size="lg"
                      variant={priceBreakdown.fullyCoveredByQuota ? 'success' : 'primary'}
                      disabled={submittingCheckout}
                      onClick={() => void handleConfirmAndPay()}
                      data-testid="booking-submit-pay"
                    >
                      {priceBreakdown.fullyCoveredByQuota ? (
                        <>
                          <Sparkles className="h-4 w-4" />
                          {submittingCheckout
                            ? 'Confirming…'
                            : 'Confirm, fully covered by your plan'}
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="h-4 w-4" />
                          {submittingCheckout
                            ? 'Opening Xendit checkout…'
                            : `Pay ${formatIDR(priceBreakdown.totalIdr)} with Xendit`}
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* STICKY BOOKING SUMMARY SIDEBAR */}
        <aside className="lg:col-span-4">
          <div className="sticky top-22 rounded-[22px] border border-neutral-200 bg-neutral-0 p-5 shadow-[var(--shadow-floating)]">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3.5">
              <span className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
                BOOKING SUMMARY
              </span>
              {holdId ? (
                <Badge variant="signal" className="font-lab">
                  <Lock className="h-3 w-3" /> {countdownLabel}
                </Badge>
              ) : (
                <Badge variant="neutral">WIB</Badge>
              )}
            </div>

            <div className="mt-4 space-y-2.5 text-sm">
              <div>
                <p className="font-bold text-navy-900">{selectedRoom?.name}</p>
                <p className="text-xs text-slate-500">
                  {selectedLocation?.name} · {selectedRoom?.code} · Up to {selectedRoom?.capacity}{' '}
                  pax
                </p>
              </div>

              <div className="flex items-center gap-2 rounded-[10px] bg-cloud-50 px-3 py-2 text-xs">
                <Calendar className="h-3.5 w-3.5 text-steel-600" />
                <span className="font-medium text-navy-900">
                  {formatDateWibReadable(dateWib)}
                </span>
              </div>

              {selectionValidation.valid ? (
                <div className="flex items-center justify-between rounded-[10px] bg-signal-100 px-3 py-2 text-xs text-ink">
                  <span className="inline-flex items-center gap-1.5 font-lab font-bold">
                    <Clock className="h-3.5 w-3.5" />
                    {minutesToTime(selectionValidation.startMinute!)}–
                    {minutesToTime(selectionValidation.endMinute!)} WIB
                  </span>
                  <span className="font-lab font-bold">{formatHours(durationHours)}</span>
                </div>
              ) : (
                <p className="rounded-[10px] border border-dashed border-neutral-300 px-3 py-2 text-xs text-slate-500">
                  Select at least 1 hour (two 30-min slots) to calculate your live total.
                </p>
              )}
            </div>

            {priceBreakdown ? (
              <div className="mt-4 space-y-2 border-t border-neutral-200 pt-4 text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>Room subtotal</span>
                  <span className="font-lab font-semibold text-navy-900">
                    {formatIDR(priceBreakdown.roomAfterMemberDiscountIdr)}
                  </span>
                </div>
                {priceBreakdown.quotaDiscountIdr > 0 ? (
                  <div className="flex justify-between text-success">
                    <span>Plan quota (-{formatHours(priceBreakdown.quotaHoursApplied)})</span>
                    <span className="font-lab font-semibold">
                      -{formatIDR(priceBreakdown.quotaDiscountIdr)}
                    </span>
                  </div>
                ) : null}
                {priceBreakdown.addOnsTotalIdr > 0 ? (
                  <div className="flex justify-between text-slate-500">
                    <span>Add-ons ({priceBreakdown.addOnLines.length})</span>
                    <span className="font-lab font-semibold text-navy-900">
                      {formatIDR(priceBreakdown.addOnsTotalIdr)}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between text-slate-500">
                  <span>PPN 11%</span>
                  <span className="font-lab font-semibold text-navy-900">
                    {formatIDR(priceBreakdown.taxIdr)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between border-t border-neutral-200 pt-3">
                  <span className="text-sm font-bold text-navy-900">Estimated total</span>
                  <NumberRoll
                    value={formatIDR(priceBreakdown.totalIdr)}
                    className="text-xl font-extrabold text-navy-900"
                  />
                </div>
              </div>
            ) : null}

            <div className="mt-4 rounded-[12px] bg-cloud-50 p-3 text-[11px] leading-relaxed text-slate-500">
              Free cancellation up to 24 hours before meeting start. All rooms include 1 Gbps fiber
              Wi-Fi, display casting, and lobby reception.
            </div>
            <FieldError message={undefined} />
          </div>
        </aside>
      </div>
    </div>
  );
}
