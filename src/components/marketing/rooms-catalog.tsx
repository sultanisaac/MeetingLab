'use client';

import * as React from 'react';
import Link from 'next/link';
import { Users, MapPin, Clock, Sparkles, ArrowRight, RotateCcw, Star, Pencil } from 'lucide-react';
import { formatIDR } from '@/domain/format';
import type { Location, Room } from '@/domain/schemas';
import { RoomImage } from '@/components/rooms/room-image';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/skeleton';
import { SignalPulse } from '@/components/motion/blueprint-signal';

export interface RoomCatalogEntry {
  room: Room;
  location: Location;
  nextFreeSlot: string | null;
  availableNow: boolean;
}

const ANY_PRICE_CAP = 50_000_000;

export function RoomsCatalog({
  entries,
  locations,
  initialLocation = 'all',
  initialMinCapacity = 0,
  isAdmin = false,
}: {
  entries: RoomCatalogEntry[];
  locations: Location[];
  initialLocation?: string;
  initialMinCapacity?: number;
  isAdmin?: boolean;
}) {
  const [locationFilter, setLocationFilter] = React.useState<string>(initialLocation);
  const [minCapacity, setMinCapacity] = React.useState<number>(initialMinCapacity);
  const [maxPrice, setMaxPrice] = React.useState<number>(ANY_PRICE_CAP);
  const [amenityQuery, setAmenityQuery] = React.useState<string>('all');
  const [availableNowOnly, setAvailableNowOnly] = React.useState<boolean>(false);

  const amenityOptions = [
    { value: 'all', label: 'Any amenity' },
    { value: '4K', label: '4K Display' },
    { value: 'Whiteboard', label: 'Whiteboard' },
    { value: 'Video', label: 'Video Conferencing' },
    { value: 'Soundproofing', label: 'Acoustic Booth' },
  ];

  const filtered = React.useMemo(() => {
    return entries.filter(({ room, availableNow }) => {
      if (locationFilter !== 'all' && room.locationId !== locationFilter) return false;
      if (room.capacity < minCapacity) return false;
      if (room.hourlyRateIdr > maxPrice) return false;
      if (availableNowOnly && !availableNow) return false;
      if (
        amenityQuery !== 'all' &&
        !room.amenities.some((a) => a.toLowerCase().includes(amenityQuery.toLowerCase()))
      ) {
        return false;
      }
      return true;
    });
  }, [entries, locationFilter, minCapacity, maxPrice, amenityQuery, availableNowOnly]);

  const resetFilters = () => {
    setLocationFilter('all');
    setMinCapacity(0);
    setMaxPrice(ANY_PRICE_CAP);
    setAmenityQuery('all');
    setAvailableNowOnly(false);
  };

  return (
    <div>
      {/* Filter Toolbar */}
      <div className="rounded-[20px] border border-neutral-200 bg-neutral-0 p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label
              htmlFor="filter-location"
              className="mb-1 block font-lab text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              Location
            </label>
            <select
              id="filter-location"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="h-10 w-full rounded-[8px] border border-neutral-300 bg-neutral-0 px-3 text-sm font-medium text-navy-900"
            >
              <option value="all">All Central Jakarta (3)</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-capacity"
              className="mb-1 block font-lab text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              Capacity
            </label>
            <select
              id="filter-capacity"
              value={minCapacity}
              onChange={(e) => setMinCapacity(Number(e.target.value))}
              className="h-10 w-full rounded-[8px] border border-neutral-300 bg-neutral-0 px-3 text-sm font-medium text-navy-900"
            >
              <option value={0}>Any capacity (2–40 pax)</option>
              <option value={2}>2+ pax (Focus Pod & up)</option>
              <option value={4}>4+ pax (Huddle & up)</option>
              <option value={8}>8+ pax (Boardroom & up)</option>
              <option value={16}>16+ pax (Pitch / Event)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-amenity"
              className="mb-1 block font-lab text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              Amenities
            </label>
            <select
              id="filter-amenity"
              value={amenityQuery}
              onChange={(e) => setAmenityQuery(e.target.value)}
              className="h-10 w-full rounded-[8px] border border-neutral-300 bg-neutral-0 px-3 text-sm font-medium text-navy-900"
            >
              {amenityOptions.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-price"
              className="mb-1 block font-lab text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              Max Hourly Rate
            </label>
            <select
              id="filter-price"
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="h-10 w-full rounded-[8px] border border-neutral-300 bg-neutral-0 px-3 text-sm font-medium text-navy-900"
            >
              <option value={ANY_PRICE_CAP}>Any hourly rate</option>
              <option value={150_000}>Up to Rp 150.000/h</option>
              <option value={275_000}>Up to Rp 275.000/h</option>
              <option value={450_000}>Up to Rp 450.000/h</option>
              <option value={1_000_000}>Up to Rp 1.000.000/h</option>
            </select>
          </div>

          <div className="flex flex-col justify-end">
            <button
              type="button"
              onClick={() => setAvailableNowOnly((prev) => !prev)}
              aria-pressed={availableNowOnly}
              className={`flex h-10 w-full items-center justify-center gap-2 rounded-[8px] border px-3 text-sm font-semibold transition-colors cursor-pointer ${
                availableNowOnly
                  ? 'border-signal-500 bg-signal-100 text-ink'
                  : 'border-neutral-300 bg-cloud-50 text-navy-900 hover:bg-mist-100'
              }`}
            >
              <SignalPulse size="xs" />
              Available now
            </button>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-neutral-200 pt-3 text-xs text-slate-500">
          <span>
            Showing <strong className="font-lab text-navy-900">{filtered.length}</strong> of{' '}
            <strong className="font-lab text-navy-900">{entries.length}</strong> meeting rooms
          </span>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 font-semibold text-steel-600 hover:text-navy-900 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset filters
          </button>
        </div>
      </div>

      {/* Room Cards Grid */}
      {filtered.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={<Sparkles className="h-5 w-5" />}
            title="No meeting rooms match these filters"
            description="Try widening your capacity, location, or toggling off 'Available now' to view tomorrow's open WIB schedule."
            action={
              <Button variant="outline" onClick={resetFilters}>
                Clear all filters
              </Button>
            }
          />
        </div>
      ) : (
        <div className="mt-7 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map(({ room, location, nextFreeSlot, availableNow }) => (
            <article
              key={room.id}
              className="group flex flex-col overflow-hidden rounded-[22px] border border-neutral-200 bg-neutral-0 transition-colors hover:border-navy-700"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-navy-800">
                <RoomImage
                  room={room}
                  alt={`${room.name} meeting room at ${location.name}`}
                  className="transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-navy-950/90 px-2.5 py-1 font-lab text-[11px] font-bold text-signal-500 border border-line-400/60">
                    {room.code}
                  </span>
                  {room.featuredBadge ? (
                    <span className="rounded-full bg-signal-500 px-2.5 py-1 text-[11px] font-bold text-ink">
                      {room.featuredBadge}
                    </span>
                  ) : null}
                  {availableNow ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-950/90 px-2.5 py-1 text-[11px] font-semibold text-neutral-0 border border-success/50">
                      <span className="h-2 w-2 rounded-full bg-success" />
                      Open now
                    </span>
                  ) : null}
                </div>

                {/* Live Rating Pill */}
                <div className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full border border-line-400/50 bg-navy-950/90 px-2.5 py-1 font-lab text-[11px] font-bold text-neutral-0">
                  <Star className="h-3 w-3 fill-signal-500 text-signal-500" />
                  <span>{(room.rating ?? 4.8).toFixed(1)}</span>
                  <span className="text-neutral-300">({room.reviewCount ?? 24})</span>
                </div>

                {isAdmin ? (
                  <Link
                    href={`/admin/rooms/${room.id}/edit`}
                    className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-neutral-0/95 px-2.5 py-1 text-[11px] font-bold text-navy-900 shadow-sm transition-colors hover:bg-signal-500 hover:text-ink"
                    title={`Edit ${room.name} in Admin`}
                  >
                    <Pencil className="h-3 w-3" />
                    Edit
                  </Link>
                ) : null}
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="inline-flex items-center gap-1 text-xs font-medium text-steel-600">
                        <MapPin className="h-3.5 w-3.5" />
                        {location.name}
                      </p>
                      <h3 className="mt-0.5 text-lg font-bold text-navy-900">{room.name}</h3>
                    </div>
                    <Badge variant="neutral">
                      <Users className="h-3 w-3" />
                      {room.capacity} pax
                    </Badge>
                  </div>

                  <p className="mt-2 line-clamp-2 text-sm text-slate-500">{room.description}</p>

                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {room.amenities.slice(0, 3).map((item) => (
                      <span
                        key={item}
                        className="rounded-full bg-cloud-50 px-2.5 py-0.5 text-[11px] font-medium text-navy-900 border border-neutral-200"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 border-t border-neutral-200 pt-4">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="font-lab text-lg font-extrabold text-navy-900">
                        {formatIDR(room.hourlyRateIdr)}
                      </span>
                      <span className="font-lab text-xs text-slate-500">/hour</span>
                      <p className="font-lab text-[11px] text-steel-600">
                        Member rate: {formatIDR(room.memberHourlyRateIdr)}/h (-20%)
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 font-lab text-[11px] text-slate-500">
                      <Clock className="h-3 w-3 text-steel-600" />
                      {nextFreeSlot ?? 'Tomorrow 08:00'}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/rooms/${room.slug}`}>Room specs</Link>
                    </Button>
                    <Button variant="primary" size="sm" asChild>
                      <Link href={`/book?room=${room.id}`}>
                        Book room
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

