import type { Metadata } from 'next';
import Link from 'next/link';
import { Settings2 } from 'lucide-react';
import {
  computeDailyAvailability,
  findNextAvailableHourLabel,
  isRoomAvailableNow,
} from '@/domain/availability';
import { getJakartaNowParts } from '@/domain/format';
import { getCurrentAuth } from '@/server/auth/session';
import { getRepositories } from '@/server/repositories';
import { RoomsCatalog, type RoomCatalogEntry } from '@/components/marketing/rooms-catalog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Hourly Meeting Rooms in Central Jakarta',
  description:
    'Browse 14 acoustic Focus Pods, Huddle Rooms, Boardrooms, Pitch Theaters, and a 40-seat Event Lab across Menteng, Kebon Sirih, and Thamrin.',
};

export const dynamic = 'force-dynamic';

export default async function RoomsPage({
  searchParams,
}: {
  searchParams: Promise<{ location?: string; capacity?: string }>;
}) {
  const [query, repos, auth] = await Promise.all([
    searchParams,
    getRepositories(),
    getCurrentAuth(),
  ]);
  const isAdmin = auth?.user.role === 'admin';
  const todayWib = getJakartaNowParts().dateWib;
  const [locations, rooms, todayBookings] = await Promise.all([
    repos.locations.listAll(),
    repos.rooms.listAll(),
    repos.bookings.listByDate(todayWib),
  ]);

  const activeStatuses = new Set(['confirmed', 'checked_in', 'completed']);
  const locMap = new Map(locations.map((l) => [l.id, l]));

  const activeRooms = rooms.filter((r) => r.active);
  const signalsByRoom = await repos.getDaySignalsForRooms(
    activeRooms.map((r) => r.id),
    todayWib,
  );

  const entries: RoomCatalogEntry[] = activeRooms.map((room) => {
    const roomBookings = todayBookings
      .filter((b) => b.roomId === room.id && activeStatuses.has(b.status))
      .map((b) => ({ startMinute: b.startMinute, endMinute: b.endMinute }));
    const signals = signalsByRoom[room.id] ?? { holds: [], blockedSlots: [] };
    const avail = computeDailyAvailability({
      dateWib: todayWib,
      bookedRanges: roomBookings,
      activeHolds: signals.holds.map((h) => ({ slotKey: h.slotKey, userId: h.userId })),
      blockedSlots: signals.blockedSlots,
    });
    return {
      room,
      location: locMap.get(room.locationId) ?? locations[0],
      nextFreeSlot: findNextAvailableHourLabel(avail),
      availableNow: isRoomAvailableNow(avail),
    };
  });

  const initialLocation =
    query.location && locations.some((l) => l.id === query.location)
      ? query.location
      : 'all';
  const parsedCap = Number(query.capacity ?? 0);
  const initialMinCapacity = Number.isFinite(parsedCap) && parsedCap > 0 ? parsedCap : 0;

  return (
    <>
      <section className="border-b border-neutral-200 bg-blueprint-light py-12 text-navy-900 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Badge variant="signal">
              {activeRooms.length} ROOMS · {locations.length} CENTRAL JAKARTA HUBS
            </Badge>
            {isAdmin ? (
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin/rooms">
                  <Settings2 className="h-3.5 w-3.5 text-steel-600" />
                  Manage rooms in Admin
                </Link>
              </Button>
            ) : null}
          </div>
          <h1 className="mt-4 text-h1 text-navy-900">
            Book meeting rooms by the hour in WIB
          </h1>
          <p className="mt-3 max-w-2xl text-base text-slate-500">
            30-minute granularity, 1-hour minimum, instant Xendit payment, and automatic 20% member
            savings for Virtual Office tenants.
          </p>
        </div>
      </section>

      <section className="bg-cloud-50 py-10 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <RoomsCatalog
            entries={entries}
            locations={locations}
            initialLocation={initialLocation}
            initialMinCapacity={initialMinCapacity}
            isAdmin={isAdmin}
          />
        </div>
      </section>
    </>
  );
}
