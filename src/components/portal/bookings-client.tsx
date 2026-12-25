'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Calendar,
  CalendarDays,
  Clock,
  List,
  MapPin,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { MAX_BOOKING_DAYS_AHEAD } from '@/domain/constants';
import {
  addDaysToDateWib,
  formatDateWibReadable,
  formatHours,
  formatIDR,
  formatTimeRangeWib,
  minutesToTime,
} from '@/domain/format';
import { BookingMonthCalendar } from '@/components/booking/booking-month-calendar';
import type { Booking, Location, Room } from '@/domain/schemas';
import { cancelBookingAction, rescheduleBookingAction } from '@/server/actions/portal';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FieldLabel, SelectNative } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';

export function PortalBookingsClient({
  bookings,
  rooms,
  locations,
  todayWib,
}: {
  bookings: Booking[];
  rooms: Room[];
  locations: Location[];
  todayWib: string;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [viewMode, setViewMode] = React.useState<'list' | 'calendar'>('list');
  const [rescheduleTarget, setRescheduleTarget] = React.useState<Booking | null>(null);
  const [newDate, setNewDate] = React.useState(addDaysToDateWib(todayWib, 1));
  const [newStartMinute, setNewStartMinute] = React.useState(10 * 60);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = React.useState<Booking | null>(null);

  const roomMap = React.useMemo(() => new Map(rooms.map((r) => [r.id, r])), [rooms]);
  const locMap = React.useMemo(() => new Map(locations.map((l) => [l.id, l])), [locations]);

  const upcoming = bookings.filter(
    (b) => (b.status === 'confirmed' || b.status === 'checked_in') && b.dateWib >= todayWib,
  );
  const past = bookings.filter(
    (b) => b.status === 'completed' || (b.status === 'confirmed' && b.dateWib < todayWib),
  );
  const cancelled = bookings.filter((b) => b.status === 'cancelled' || b.status === 'expired');

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setBusyId(cancelTarget.id);
    try {
      const res = await cancelBookingAction(cancelTarget.id);
      if (!res.ok) {
        toast({ title: 'Cancellation failed', description: res.error, variant: 'danger' });
        return;
      }
      setCancelTarget(null);
      toast({ title: 'Booking cancelled', description: res.message, variant: 'success' });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleReschedule = async () => {
    if (!rescheduleTarget) return;
    setBusyId(rescheduleTarget.id);
    try {
      const res = await rescheduleBookingAction({
        bookingId: rescheduleTarget.id,
        newDateWib: newDate,
        newStartMinute,
      });
      if (!res.ok) {
        toast({ title: 'Cannot reschedule', description: res.error, variant: 'danger' });
        return;
      }
      setRescheduleTarget(null);
      toast({ title: 'Booking rescheduled', description: res.message, variant: 'success' });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const renderBookingRows = (list: Booking[], allowActions: boolean) => {
    if (list.length === 0) {
      return (
        <EmptyState
          icon={<CalendarDays className="h-5 w-5" />}
          title="No bookings in this view"
          description="Book any Central Jakarta meeting room in 1-hour WIB blocks using your included quota or member rate."
          action={
            <Button asChild size="sm">
              <Link href="/book">
                <Plus className="h-4 w-4" /> Book a room
              </Link>
            </Button>
          }
        />
      );
    }

    if (viewMode === 'calendar') {
      // Group by WIB date for clean calendar schedule view
      const grouped = new Map<string, Booking[]>();
      for (const b of list) {
        const arr = grouped.get(b.dateWib) ?? [];
        arr.push(b);
        grouped.set(b.dateWib, arr);
      }
      return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[...grouped.entries()].map(([dateKey, dayItems]) => (
            <div
              key={dateKey}
              className="rounded-[18px] border border-neutral-200 bg-neutral-0 p-4"
            >
              <div className="flex items-center justify-between border-b border-neutral-200 pb-2.5">
                <span className="font-lab text-xs font-bold text-navy-900">
                  {formatDateWibReadable(dateKey)}
                </span>
                <Badge variant="signal">{dayItems.length}</Badge>
              </div>
              <div className="mt-3 space-y-2.5">
                {dayItems.map((b) => {
                  const room = roomMap.get(b.roomId);
                  return (
                    <div
                      key={b.id}
                      className="rounded-[12px] border border-neutral-200 bg-cloud-50 p-3 text-xs"
                    >
                      <p className="font-lab font-bold text-steel-600">
                        {formatTimeRangeWib(b.startMinute, b.endMinute)}
                      </p>
                      <p className="mt-0.5 font-bold text-navy-900">{b.title}</p>
                      <p className="text-slate-500">
                        {room?.name} ({room?.code})
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {list.map((b) => {
          const room = roomMap.get(b.roomId);
          const loc = locMap.get(b.locationId);
          return (
            <div
              key={b.id}
              data-testid={`portal-booking-${b.id}`}
              className="flex flex-col justify-between gap-4 rounded-[18px] border border-neutral-200 bg-neutral-0 p-5 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-lab text-xs font-bold text-steel-600">
                    {b.bookingCode}
                  </span>
                  <Badge
                    variant={
                      b.status === 'confirmed' || b.status === 'checked_in'
                        ? 'success'
                        : b.status === 'cancelled' || b.status === 'expired'
                          ? 'danger'
                          : 'neutral'
                    }
                    className="capitalize"
                  >
                    {b.status.replace('_', ' ')}
                  </Badge>
                  {b.quotaHoursApplied > 0 ? (
                    <Badge variant="signal">Quota: {formatHours(b.quotaHoursApplied)}</Badge>
                  ) : null}
                </div>
                <h3 className="text-base font-bold text-navy-900">{b.title}</h3>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 font-semibold text-navy-900">
                    <MapPin className="h-3.5 w-3.5 text-steel-600" />
                    {room?.name ?? b.roomId} ({loc?.shortName})
                  </span>
                  <span className="inline-flex items-center gap-1 font-lab">
                    <Clock className="h-3.5 w-3.5 text-steel-600" />
                    {formatDateWibReadable(b.dateWib)} ·{' '}
                    {formatTimeRangeWib(b.startMinute, b.endMinute)}
                  </span>
                  <span className="font-lab font-semibold text-navy-900">
                    {formatIDR(b.totalIdr)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {allowActions ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setRescheduleTarget(b);
                        setNewDate(b.dateWib >= todayWib ? b.dateWib : addDaysToDateWib(todayWib, 1));
                        setNewStartMinute(b.startMinute);
                      }}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Reschedule
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setCancelTarget(b)}
                      className="text-danger hover:bg-danger/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Cancel
                    </Button>
                  </>
                ) : (
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/book?room=${b.roomId}`}>
                      <RotateCcw className="h-3.5 w-3.5" />
                      Rebook room
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const maxBookingDateWib = addDaysToDateWib(todayWib, MAX_BOOKING_DAYS_AHEAD - 1);
  const rescheduleDuration = rescheduleTarget?.durationMinutes ?? 60;
  const startOptions = Array.from({ length: 12 }, (_, i) => 8 * 60 + i * 60).filter(
    (m) => m + rescheduleDuration <= 20 * 60,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
            ROOM SCHEDULE · WIB
          </p>
          <h1 className="mt-1 text-h2 text-navy-900">Bookings</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Free cancellation & quota refund up to 24 hours before meeting start.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-[8px] border border-neutral-200 bg-neutral-0 p-1">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                viewMode === 'list' ? 'bg-navy-900 text-neutral-0' : 'text-slate-500'
              }`}
            >
              <List className="h-3.5 w-3.5" /> List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                viewMode === 'calendar' ? 'bg-navy-900 text-neutral-0' : 'text-slate-500'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" /> Calendar
            </button>
          </div>
          <Button asChild size="sm">
            <Link href="/book">
              <Plus className="h-4 w-4" /> New booking
            </Link>
          </Button>
        </div>
      </div>

      <Tabs defaultValue="upcoming">
        <TabsList>
          <TabsTrigger value="upcoming">Upcoming ({upcoming.length})</TabsTrigger>
          <TabsTrigger value="past">Past ({past.length})</TabsTrigger>
          <TabsTrigger value="cancelled">Cancelled ({cancelled.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="upcoming">{renderBookingRows(upcoming, true)}</TabsContent>
        <TabsContent value="past">{renderBookingRows(past, false)}</TabsContent>
        <TabsContent value="cancelled">{renderBookingRows(cancelled, false)}</TabsContent>
      </Tabs>

      {/* Reschedule Dialog */}
      <Dialog
        open={Boolean(rescheduleTarget)}
        onOpenChange={(open) => !open && setRescheduleTarget(null)}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Reschedule booking</DialogTitle>
            <DialogDescription>
              Pick a new WIB date and hourly window for {rescheduleTarget?.title} (
              {rescheduleTarget ? formatHours(rescheduleTarget.durationMinutes / 60) : ''}).
              Availability is checked live before saving.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <FieldLabel>New date (WIB)</FieldLabel>
              <div className="mt-1.5">
                <BookingMonthCalendar
                  selectedDateWib={newDate}
                  todayWib={todayWib}
                  minDateWib={todayWib}
                  maxDateWib={maxBookingDateWib}
                  onSelectDate={setNewDate}
                />
              </div>
            </div>
            <div>
              <FieldLabel htmlFor="resched-start">New time window (WIB)</FieldLabel>
              <SelectNative
                id="resched-start"
                value={newStartMinute}
                onChange={(e) => setNewStartMinute(Number(e.target.value))}
              >
                {startOptions.map((m) => (
                  <option key={m} value={m}>
                    {minutesToTime(m)} - {minutesToTime(m + rescheduleDuration)} WIB
                  </option>
                ))}
              </SelectNative>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setRescheduleTarget(null)}>
                Close
              </Button>
              <Button
                disabled={busyId !== null}
                onClick={() => void handleReschedule()}
              >
                {busyId ? 'Checking availability…' : 'Confirm reschedule'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Cancel Policy Dialog */}
      <Dialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => !open && setCancelTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel this reservation?</DialogTitle>
            <DialogDescription>
              MeetingLab offers free cancellation and instant quota restoration until 24 hours
              before the meeting starts.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-[12px] bg-cloud-50 p-3.5 text-xs text-navy-900">
            <p className="font-bold">{cancelTarget?.title}</p>
            <p className="mt-1 font-lab text-slate-500">
              {cancelTarget?.dateWib} ·{' '}
              {cancelTarget
                ? formatTimeRangeWib(cancelTarget.startMinute, cancelTarget.endMinute)
                : ''}
            </p>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCancelTarget(null)}>
              Keep booking
            </Button>
            <Button
              variant="danger"
              disabled={busyId !== null}
              onClick={() => void handleCancel()}
            >
              {busyId ? 'Cancelling…' : 'Confirm cancellation'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

