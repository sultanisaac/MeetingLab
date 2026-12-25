'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ExternalLink, Pencil, Plus, Save, Star, Wrench } from 'lucide-react';
import { formatIDR } from '@/domain/format';
import { getMemberHourlyRateIdr } from '@/domain/pricing';
import type { Location, Room } from '@/domain/schemas';
import {
  updateRoomConfigAction,
  updateRoomMaintenanceBlocksAction,
} from '@/server/actions/admin';
import { RoomImage } from '@/components/rooms/room-image';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FieldLabel, Input, SelectNative } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/toast';

const MAINTENANCE_SLOTS = [
  { key: '08:00', label: '08:00 - 09:00' },
  { key: '09:00', label: '09:00 - 10:00' },
  { key: '10:00', label: '10:00 - 11:00' },
  { key: '11:00', label: '11:00 - 12:00' },
  { key: '12:00', label: '12:00 - 13:00' },
  { key: '13:00', label: '13:00 - 14:00' },
  { key: '14:00', label: '14:00 - 15:00' },
  { key: '15:00', label: '15:00 - 16:00' },
  { key: '16:00', label: '16:00 - 17:00' },
  { key: '17:00', label: '17:00 - 18:00' },
  { key: '18:00', label: '18:00 - 19:00' },
  { key: '19:00', label: '19:00 - 20:00' },
];

export function RoomsManagerClient({
  rooms,
  locations,
  todayWib,
  useVercelBlob = false,
}: {
  rooms: Room[];
  locations: Location[];
  todayWib: string;
  useVercelBlob?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const locMap = React.useMemo(() => new Map(locations.map((l) => [l.id, l])), [locations]);

  // Inline quick-edit draft overrides (cleared per room on save so server refreshes always win)
  const [rateDrafts, setRateDrafts] = React.useState<Record<string, number>>({});
  const [activeDrafts, setActiveDrafts] = React.useState<Record<string, boolean>>({});
  const [hubFilter, setHubFilter] = React.useState<string>('all');
  const [savingRoomId, setSavingRoomId] = React.useState<string | null>(null);

  // Maintenance slot blocker
  const [blockRoomId, setBlockRoomId] = React.useState(rooms[0]?.id ?? '');
  const [blockDate, setBlockDate] = React.useState(todayWib);
  const [blockedSlots, setBlockedSlots] = React.useState<string[]>([]);
  const [savingBlocks, setSavingBlocks] = React.useState(false);

  const visibleRooms = React.useMemo(
    () => (hubFilter === 'all' ? rooms : rooms.filter((r) => r.locationId === hubFilter)),
    [rooms, hubFilter],
  );

  const activeCount = rooms.filter((r) => r.active).length;
  const avgRating =
    rooms.length > 0
      ? rooms.reduce((sum, r) => sum + (r.rating ?? 4.8), 0) / rooms.length
      : 4.8;

  const handleSaveRoom = async (room: Room) => {
    const nextRate = rateDrafts[room.id] ?? room.hourlyRateIdr;
    const nextActive = activeDrafts[room.id] ?? room.active;
    setSavingRoomId(room.id);
    try {
      const res = await updateRoomConfigAction({
        roomId: room.id,
        hourlyRateIdr: nextRate,
        active: nextActive,
      });
      if (!res.ok) {
        toast({ title: 'Update failed', description: res.error, variant: 'danger' });
        return;
      }
      setRateDrafts((prev) => {
        const next = { ...prev };
        delete next[room.id];
        return next;
      });
      setActiveDrafts((prev) => {
        const next = { ...prev };
        delete next[room.id];
        return next;
      });
      toast({ title: 'Room pricing updated', description: res.message, variant: 'success' });
      router.refresh();
    } finally {
      setSavingRoomId(null);
    }
  };

  const toggleSlot = (slot: string) => {
    setBlockedSlots((prev) =>
      prev.includes(slot) ? prev.filter((s) => s !== slot) : [...prev, slot],
    );
  };

  const handleSaveBlocks = async () => {
    setSavingBlocks(true);
    try {
      const res = await updateRoomMaintenanceBlocksAction({
        roomId: blockRoomId,
        dateWib: blockDate,
        slots: blockedSlots,
      });
      if (!res.ok) {
        toast({
          title: 'Could not save maintenance block',
          description: res.error,
          variant: 'danger',
        });
        return;
      }
      toast({ title: 'Maintenance schedule saved', description: res.message, variant: 'success' });
      router.refresh();
    } finally {
      setSavingBlocks(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
            INVENTORY & LIVE ROOM CMS
          </p>
          <h1 className="mt-1 text-h2 text-navy-900">Rooms & Pricing Management</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Edit room photos, hourly IDR rates, ratings, badges, and amenities—or add a new room
            live to <code className="font-lab text-xs text-navy-900">/rooms</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" size="sm" asChild>
            <Link href="/rooms" target="_blank">
              Open /rooms catalog
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </Button>
          <Button variant="primary" size="sm" asChild>
            <Link href="/admin/rooms/new" data-testid="admin-add-room-btn">
              <Plus className="h-4 w-4" />
              Add new room
            </Link>
          </Button>
        </div>
      </div>

      {/* Quick Inventory Summary + Hub Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-neutral-200 bg-neutral-0 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="text-slate-500">
            Total rooms: <strong className="font-lab text-navy-900">{rooms.length}</strong>
          </span>
          <span className="text-slate-500">
            Bookable live: <strong className="font-lab text-success">{activeCount}</strong>
          </span>
          <span className="inline-flex items-center gap-1 text-slate-500">
            Avg rating:{' '}
            <Star className="h-3.5 w-3.5 fill-signal-500 text-signal-600" />
            <strong className="font-lab text-navy-900">{avgRating.toFixed(2)}</strong>
          </span>
          <Badge variant={useVercelBlob ? 'success' : 'neutral'} className="font-lab text-[10px]">
            {useVercelBlob ? 'Photos: Vercel Blob CDN' : 'Photos: Redis fallback'}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setHubFilter('all')}
            className={`rounded-full px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
              hubFilter === 'all'
                ? 'bg-navy-900 text-neutral-0'
                : 'bg-cloud-50 text-slate-500 hover:text-navy-900'
            }`}
          >
            All hubs
          </button>
          {locations.map((loc) => (
            <button
              key={loc.id}
              type="button"
              onClick={() => setHubFilter(loc.id)}
              className={`rounded-full px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                hubFilter === loc.id
                  ? 'bg-navy-900 text-neutral-0'
                  : 'bg-cloud-50 text-slate-500 hover:text-navy-900'
              }`}
            >
              {loc.shortName}
            </button>
          ))}
        </div>
      </div>

      {/* Mobile Room Cards (zero horizontal cutoff on phones) */}
      <div className="space-y-3 md:hidden">
        {visibleRooms.map((room) => {
          const draftRate = rateDrafts[room.id] ?? room.hourlyRateIdr;
          const draftActive = activeDrafts[room.id] ?? room.active;
          const hasQuickChange =
            draftRate !== room.hourlyRateIdr || draftActive !== room.active;
          return (
            <div
              key={room.id}
              className="rounded-[20px] border border-neutral-200 bg-neutral-0 p-4 space-y-3.5"
            >
              <div className="flex items-start gap-3">
                <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-[10px] border border-neutral-200 bg-navy-800">
                  <RoomImage room={room} alt={room.name} sizes="80px" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="font-bold text-navy-900">{room.name}</p>
                    {room.featuredBadge ? (
                      <Badge variant="signal" className="py-0 text-[10px]">
                        {room.featuredBadge}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-0.5 font-lab text-[11px] text-slate-500">
                    {room.code} · {room.capacity} pax · {locMap.get(room.locationId)?.shortName}
                  </p>
                  <p className="mt-0.5 inline-flex items-center gap-1 font-lab text-[11px] text-slate-500">
                    <Star className="h-3 w-3 fill-signal-500 text-signal-600" />
                    <strong className="text-navy-900">{(room.rating ?? 4.8).toFixed(1)}</strong>
                    <span>({room.reviewCount ?? 24})</span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-[12px] bg-cloud-50 p-3">
                <div>
                  <label className="block font-lab text-[10px] font-bold uppercase text-slate-500">
                    Standard (IDR/h)
                  </label>
                  <Input
                    type="number"
                    step={5000}
                    min={50000}
                    value={draftRate}
                    onChange={(e) =>
                      setRateDrafts((prev) => ({
                        ...prev,
                        [room.id]: Number(e.target.value) || 0,
                      }))
                    }
                    className="mt-1 h-9 w-full font-lab text-xs"
                  />
                  <p className="mt-1 font-lab text-[10px] font-semibold text-steel-600">
                    Member: {formatIDR(getMemberHourlyRateIdr(draftRate))}/h
                  </p>
                </div>
                <div className="flex flex-col items-end justify-between">
                  <span className="font-lab text-[10px] font-bold uppercase text-slate-500">
                    Bookable live
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-navy-900">
                      {draftActive ? 'Active' : 'Hidden'}
                    </span>
                    <Switch
                      checked={draftActive}
                      onCheckedChange={(val) =>
                        setActiveDrafts((prev) => ({ ...prev, [room.id]: val }))
                      }
                      aria-label={`Toggle active status for ${room.name}`}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {hasQuickChange ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    className="flex-1"
                    disabled={savingRoomId === room.id}
                    onClick={() => void handleSaveRoom(room)}
                  >
                    <Save className="h-3.5 w-3.5" />
                    {savingRoomId === room.id ? 'Saving…' : 'Save rate'}
                  </Button>
                ) : null}
                <Button size="sm" variant="outline" className="flex-1" asChild>
                  <Link href={`/admin/rooms/${room.id}/edit`}>
                    <Pencil className="h-3.5 w-3.5" />
                    Edit room
                  </Link>
                </Button>
                <Button size="sm" variant="ghost" asChild title={`Open ${room.name} on public site`}>
                  <Link href={`/rooms/${room.slug}`} target="_blank">
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Room Inventory & Quick Pricing Table */}
      <div className="hidden overflow-hidden rounded-[22px] border border-neutral-200 bg-neutral-0 md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 bg-cloud-50 font-lab text-xs uppercase text-slate-500">
                <th className="px-6 py-3.5">Room & Photo</th>
                <th className="px-4 py-3.5">Hub & Rating</th>
                <th className="px-4 py-3.5">Standard Rate (IDR/h)</th>
                <th className="px-4 py-3.5">Member (-20%)</th>
                <th className="px-4 py-3.5">Bookable</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {visibleRooms.map((room) => {
                const draftRate = rateDrafts[room.id] ?? room.hourlyRateIdr;
                const draftActive = activeDrafts[room.id] ?? room.active;
                const hasQuickChange =
                  draftRate !== room.hourlyRateIdr || draftActive !== room.active;
                return (
                  <tr key={room.id} className="hover:bg-cloud-50/60">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3.5">
                        <div className="relative h-12 w-18 shrink-0 overflow-hidden rounded-[10px] border border-neutral-200 bg-navy-800">
                          <RoomImage room={room} alt={room.name} sizes="72px" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-bold text-navy-900">{room.name}</p>
                            {room.featuredBadge ? (
                              <Badge variant="signal" className="text-[10px] py-0">
                                {room.featuredBadge}
                              </Badge>
                            ) : null}
                          </div>
                          <p className="font-lab text-[11px] text-slate-500">
                            {room.code} · {room.capacity} pax · {room.amenities.length} amenities
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 text-xs">
                      <p className="font-semibold text-navy-900">
                        {locMap.get(room.locationId)?.shortName}
                      </p>
                      <p className="mt-0.5 inline-flex items-center gap-1 font-lab text-[11px] text-slate-500">
                        <Star className="h-3 w-3 fill-signal-500 text-signal-600" />
                        <strong className="text-navy-900">{(room.rating ?? 4.8).toFixed(1)}</strong>
                        <span>({room.reviewCount ?? 24})</span>
                      </p>
                    </td>

                    <td className="px-4 py-3.5">
                      <Input
                        type="number"
                        step={5000}
                        min={50000}
                        value={draftRate}
                        onChange={(e) =>
                          setRateDrafts((prev) => ({
                            ...prev,
                            [room.id]: Number(e.target.value) || 0,
                          }))
                        }
                        className="h-9 w-36 font-lab"
                      />
                    </td>

                    <td className="px-4 py-3.5 font-lab text-xs font-semibold text-steel-600">
                      {formatIDR(getMemberHourlyRateIdr(draftRate))}/h
                    </td>

                    <td className="px-4 py-3.5">
                      <Switch
                        checked={draftActive}
                        onCheckedChange={(val) =>
                          setActiveDrafts((prev) => ({ ...prev, [room.id]: val }))
                        }
                        aria-label={`Toggle active status for ${room.name}`}
                      />
                    </td>

                    <td className="px-6 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {hasQuickChange ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={savingRoomId === room.id}
                            onClick={() => void handleSaveRoom(room)}
                          >
                            <Save className="h-3.5 w-3.5" />
                            {savingRoomId === room.id ? 'Saving…' : 'Save'}
                          </Button>
                        ) : null}
                        <Button size="sm" variant="outline" asChild>
                          <Link
                            href={`/admin/rooms/${room.id}/edit`}
                            data-testid={`admin-edit-room-${room.id}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Link>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          asChild
                          title={`Open ${room.name} on public site`}
                        >
                          <Link href={`/rooms/${room.slug}`} target="_blank">
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Maintenance Slot Blocker */}
      <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-6">
        <div className="flex items-center gap-2 text-steel-600">
          <Wrench className="h-4 w-4" />
          <span className="font-lab text-xs font-bold uppercase tracking-wider">
            MAINTENANCE SLOT BLOCKER
          </span>
        </div>
        <h2 className="mt-1 text-base font-bold text-navy-900">
          Block specific 1-hour WIB slots for AV service or deep cleaning
        </h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="blk-room">Room</FieldLabel>
            <SelectNative
              id="blk-room"
              value={blockRoomId}
              onChange={(e) => setBlockRoomId(e.target.value)}
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} · {r.name}
                </option>
              ))}
            </SelectNative>
          </div>
          <div>
            <FieldLabel htmlFor="blk-date">Date (WIB)</FieldLabel>
            <Input
              id="blk-date"
              type="date"
              min={todayWib}
              value={blockDate}
              onChange={(e) => setBlockDate(e.target.value)}
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
          {MAINTENANCE_SLOTS.map((slot) => {
            const active = blockedSlots.includes(slot.key);
            return (
              <button
                key={slot.key}
                type="button"
                onClick={() => toggleSlot(slot.key)}
                className={`whitespace-nowrap rounded-[9px] border px-2 py-2.5 font-lab text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'border-danger bg-danger text-neutral-0'
                    : 'border-neutral-200 bg-cloud-50 text-navy-900 hover:bg-mist-100'
                }`}
              >
                {slot.label}
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex items-center justify-between">
          <p className="text-xs text-slate-500">
            Selected for maintenance: <strong className="font-lab">{blockedSlots.length}</strong>{' '}
            slot(s)
          </p>
          <Button type="button" disabled={savingBlocks} onClick={() => void handleSaveBlocks()}>
            {savingBlocks ? 'Saving blocks…' : 'Apply maintenance block'}
          </Button>
        </div>
      </div>
    </div>
  );
}
