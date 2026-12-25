import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  MapPin,
  Pencil,
  Star,
  TrainFront,
  Users,
} from 'lucide-react';
import { computeDailyAvailability, findNextAvailableHourLabel } from '@/domain/availability';
import { formatIDR, getJakartaNowParts, minutesToTime } from '@/domain/format';
import { getCurrentAuth } from '@/server/auth/session';
import { getRepositories } from '@/server/repositories';
import { RoomImage } from '@/components/rooms/room-image';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const repos = await getRepositories();
  const room = await repos.rooms.findBySlug(slug);
  if (!room) return { title: 'Room Not Found' };
  return {
    title: `${room.name} (${room.code})`,
    description: `${room.description} Book hourly from ${formatIDR(room.hourlyRateIdr)}/h in Central Jakarta.`,
  };
}

export default async function RoomDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [repos, auth] = await Promise.all([getRepositories(), getCurrentAuth()]);
  const room = await repos.rooms.findBySlug(slug);
  if (!room) notFound();
  const isAdmin = auth?.user.role === 'admin';

  const todayWib = getJakartaNowParts().dateWib;
  const [location, siblingRooms, roomBookings, holds, blocked] = await Promise.all([
    repos.locations.findById(room.locationId),
    repos.rooms.listByLocation(room.locationId),
    repos.bookings.listByRoomAndDate(room.id, todayWib),
    repos.holds.listActiveSlotsForRoomDate(room.id, todayWib),
    repos.rooms.getBlockedSlots(room.id, todayWib),
  ]);

  const activeStatuses = new Set(['confirmed', 'checked_in', 'completed']);
  const availability = computeDailyAvailability({
    dateWib: todayWib,
    bookedRanges: roomBookings
      .filter((b) => activeStatuses.has(b.status))
      .map((b) => ({ startMinute: b.startMinute, endMinute: b.endMinute })),
    activeHolds: holds.map((h) => ({ slotKey: h.slotKey, userId: h.userId })),
    blockedSlots: blocked,
  });

  const nextFree = findNextAvailableHourLabel(availability);
  const openSlots = availability.filter((s) => s.status === 'available');

  return (
    <div className="bg-cloud-50 pb-20">
      {/* Crisp Light Architectural Header Band */}
      <div className="border-b border-neutral-200 bg-blueprint-light py-10 text-navy-900">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/rooms"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-steel-600 hover:text-navy-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to all rooms
            </Link>
            {isAdmin ? (
              <Button variant="outline" size="sm" asChild>
                <Link href={`/admin/rooms/${room.id}/edit`}>
                  <Pencil className="h-3.5 w-3.5 text-steel-600" />
                  Edit this room in Admin
                </Link>
              </Button>
            ) : null}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <Badge variant="signal" className="font-lab">
              {room.code}
            </Badge>
            {room.featuredBadge ? (
              <Badge variant="signal" className="bg-signal-500 text-ink">
                {room.featuredBadge}
              </Badge>
            ) : null}
            <Badge variant="neutral">{location?.name}</Badge>
            <Badge variant="neutral">
              <Users className="h-3 w-3" /> Up to {room.capacity} pax
            </Badge>
            <Badge variant="neutral" className="font-lab">
              <Star className="h-3 w-3 fill-signal-500 text-signal-600" />
              {(room.rating ?? 4.8).toFixed(1)} ({room.reviewCount ?? 24} reviews)
            </Badge>
          </div>
          <h1 className="mt-3 text-h1 text-navy-900">{room.name}</h1>
          <p className="mt-2 max-w-2xl text-base text-slate-500">{room.description}</p>
        </div>
      </div>

      {/* Main Grid */}
      <div className="mx-auto mt-8 grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-12">
        {/* Left: Visual Schematic, Amenities, Mini Floorplan */}
        <div className="space-y-6 lg:col-span-7">
          <div className="overflow-hidden rounded-[22px] border border-neutral-200 bg-navy-800">
            <div className="relative aspect-[16/10] w-full">
              <RoomImage
                room={room}
                alt={`${room.name} meeting room`}
                priority
                sizes="(max-width: 1024px) 100vw, 58vw"
              />
            </div>
          </div>

          <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-6">
            <h2 className="text-lg font-bold text-navy-900">Included room equipment & amenities</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {room.amenities.map((amenity) => (
                <div
                  key={amenity}
                  className="flex items-center gap-2.5 rounded-[12px] bg-cloud-50 px-3.5 py-2.5 text-sm font-medium text-navy-900"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                  {amenity}
                </div>
              ))}
            </div>
          </div>

          {/* Mini Floorplan Highlight (Light Drafting Style) */}
          <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-6 text-navy-900">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
                FLOOR POSITION · {location?.floorLabel}
              </h2>
              <span className="rounded-full bg-signal-100 px-2.5 py-0.5 font-lab text-[11px] font-bold text-ink">
                {room.floorPosition.zone}
              </span>
            </div>
            <div className="aspect-[16/9] w-full rounded-[14px] border border-neutral-200 bg-cloud-50 p-2">
              <svg viewBox="0 0 100 100" className="h-full w-full">
                {siblingRooms.map((r) => {
                  const isCurrent = r.id === room.id;
                  return (
                    <g key={r.id}>
                      <rect
                        x={r.floorPosition.x}
                        y={r.floorPosition.y}
                        width={r.floorPosition.w}
                        height={r.floorPosition.h}
                        rx="2"
                        fill={isCurrent ? '#FFF4CC' : '#FFFFFF'}
                        stroke={isCurrent ? '#E5AE0A' : '#CED4DA'}
                        strokeWidth={isCurrent ? 1 : 0.6}
                      />
                      <text
                        x={r.floorPosition.x + 2}
                        y={r.floorPosition.y + 6}
                        fill={isCurrent ? '#0D1318' : '#495057'}
                        fontSize="2.7"
                        fontFamily="monospace"
                        fontWeight="700"
                      >
                        {r.code}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
            {location ? (
              <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5 font-medium text-navy-900">
                  <MapPin className="h-3.5 w-3.5 text-steel-600" />
                  {location.buildingName}, {location.streetAddress}
                </span>
                {location.transit.map((t) => (
                  <span key={t.station} className="inline-flex items-center gap-1 font-lab">
                    <TrainFront className="h-3.5 w-3.5 text-steel-600" />
                    {t.station} ({t.walkMinutes}m)
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        {/* Right: Embedded Quick-Booking Card */}
        <aside className="lg:col-span-5">
          <div className="sticky top-22 rounded-[24px] border border-neutral-200 bg-neutral-0 p-6 shadow-[var(--shadow-floating)]">
            <div className="flex items-baseline justify-between border-b border-neutral-200 pb-4">
              <div>
                <p className="font-lab text-xs uppercase tracking-wider text-slate-500">
                  Standard Hourly Rate
                </p>
                <p className="mt-0.5 font-lab text-2xl font-extrabold text-navy-900">
                  {formatIDR(room.hourlyRateIdr)}
                  <span className="text-sm font-medium text-slate-500">/hour</span>
                </p>
              </div>
              <div className="text-right">
                <Badge variant="signal">Member -20%</Badge>
                <p className="mt-1 font-lab text-sm font-bold text-steel-600">
                  {formatIDR(room.memberHourlyRateIdr)}/h
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-[14px] bg-cloud-50 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-navy-900">Today&apos;s WIB availability ({todayWib})</span>
                <span className="font-lab text-steel-600">{openSlots.length} h open</span>
              </div>
              <p className="mt-1 inline-flex items-center gap-1.5 font-lab text-xs text-slate-500">
                <Clock className="h-3.5 w-3.5 text-success" />
                Next free window: {nextFree ?? 'Tomorrow 08:00–09:00 WIB'}
              </p>

              <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {availability.map((slot) => {
                  const rangeLabel = `${slot.slotKey} - ${minutesToTime(slot.endMinute)}`;
                  return slot.status === 'available' ? (
                    <Link
                      key={slot.slotKey}
                      href={`/book?room=${room.id}&date=${todayWib}&start=${slot.slotKey}`}
                      className="whitespace-nowrap rounded-[8px] border border-neutral-200 bg-neutral-0 px-2 py-2 text-center font-lab text-[11px] font-bold text-navy-900 transition-colors hover:border-signal-500 hover:bg-signal-100"
                    >
                      {rangeLabel}
                    </Link>
                  ) : (
                    <span
                      key={slot.slotKey}
                      className="whitespace-nowrap rounded-[8px] bg-mist-100 px-2 py-2 text-center font-lab text-[11px] text-neutral-400 line-through"
                    >
                      {rangeLabel}
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              <Button asChild size="lg" className="w-full">
                <Link href={`/book?room=${room.id}&date=${todayWib}`}>
                  Select slots & book now
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="md" className="w-full">
                <Link href="/pricing">Save 20% with a Virtual Office plan</Link>
              </Button>
            </div>

            <p className="mt-4 text-center font-lab text-[11px] text-slate-500">
              Free cancellation up to 24 hours before start · PPN 11% added at checkout
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

