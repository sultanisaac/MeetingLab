'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Save, Wrench } from 'lucide-react';
import { formatIDR } from '@/domain/format';
import { getMemberHourlyRateIdr } from '@/domain/pricing';
import type { Location, Room } from '@/domain/schemas';
import {
  updateRoomConfigAction,
  updateRoomMaintenanceBlocksAction,
} from '@/server/actions/admin';
import { Button } from '@/components/ui/button';
import { FieldLabel, Input, SelectNative } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/toast';

const MAINTENANCE_SLOTS = [
  '08:00',
  '08:30',
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
  '13:00',
  '13:30',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
  '17:00',
  '17:30',
  '18:00',
  '18:30',
  '19:00',
  '19:30',
];

export function RoomsManagerClient({
  rooms,
  locations,
  todayWib,
}: {
  rooms: Room[];
  locations: Location[];
  todayWib: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const locMap = React.useMemo(() => new Map(locations.map((l) => [l.id, l])), [locations]);

  const [rates, setRates] = React.useState<Record<string, number>>(() =>
    Object.fromEntries(rooms.map((r) => [r.id, r.hourlyRateIdr])),
  );
  const [actives, setActives] = React.useState<Record<string, boolean>>(() =>
    Object.fromEntries(rooms.map((r) => [r.id, r.active])),
  );
  const [savingRoomId, setSavingRoomId] = React.useState<string | null>(null);

  // Maintenance slot blocker
  const [blockRoomId, setBlockRoomId] = React.useState(rooms[0]?.id ?? '');
  const [blockDate, setBlockDate] = React.useState(todayWib);
  const [blockedSlots, setBlockedSlots] = React.useState<string[]>([]);
  const [savingBlocks, setSavingBlocks] = React.useState(false);

  const handleSaveRoom = async (roomId: string) => {
    setSavingRoomId(roomId);
    try {
      const res = await updateRoomConfigAction({
        roomId,
        hourlyRateIdr: rates[roomId],
        active: actives[roomId],
      });
      if (!res.ok) {
        toast({ title: 'Update failed', description: res.error, variant: 'danger' });
        return;
      }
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
        toast({ title: 'Could not save maintenance block', description: res.error, variant: 'danger' });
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
      <div>
        <p className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
          INVENTORY & DYNAMIC RATES
        </p>
        <h1 className="mt-1 text-h2 text-navy-900">Rooms & Pricing Management</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Edit hourly IDR rates (20% member rate updates automatically) or block slots for
          maintenance.
        </p>
      </div>

      {/* Room Rates Table */}
      <div className="overflow-hidden rounded-[22px] border border-neutral-200 bg-neutral-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 bg-cloud-50 font-lab text-xs uppercase text-slate-500">
                <th className="px-6 py-3.5">Room</th>
                <th className="px-4 py-3.5">Hub</th>
                <th className="px-4 py-3.5">Standard Rate (IDR/h)</th>
                <th className="px-4 py-3.5">Member (-20%)</th>
                <th className="px-4 py-3.5">Bookable</th>
                <th className="px-6 py-3.5 text-right">Save</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {rooms.map((room) => {
                const draftRate = rates[room.id] ?? room.hourlyRateIdr;
                const draftActive = actives[room.id] ?? room.active;
                return (
                  <tr key={room.id} className="hover:bg-cloud-50/60">
                    <td className="px-6 py-3.5">
                      <p className="font-bold text-navy-900">{room.name}</p>
                      <p className="font-lab text-[11px] text-slate-500">
                        {room.code} · {room.capacity} pax
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-navy-900">
                      {locMap.get(room.locationId)?.shortName}
                    </td>
                    <td className="px-4 py-3.5">
                      <Input
                        type="number"
                        step={5000}
                        min={50000}
                        value={draftRate}
                        onChange={(e) =>
                          setRates((prev) => ({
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
                          setActives((prev) => ({ ...prev, [room.id]: val }))
                        }
                        aria-label={`Toggle active status for ${room.name}`}
                      />
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={savingRoomId === room.id}
                        onClick={() => void handleSaveRoom(room.id)}
                      >
                        <Save className="h-3.5 w-3.5" />
                        {savingRoomId === room.id ? 'Saving…' : 'Save'}
                      </Button>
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
          Block specific 30-min WIB slots for AV service or deep cleaning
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

        <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-8">
          {MAINTENANCE_SLOTS.map((slot) => {
            const active = blockedSlots.includes(slot);
            return (
              <button
                key={slot}
                type="button"
                onClick={() => toggleSlot(slot)}
                className={`rounded-[8px] border py-2 font-lab text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'border-danger bg-danger text-neutral-0'
                    : 'border-neutral-200 bg-cloud-50 text-navy-900 hover:bg-mist-100'
                }`}
              >
                {slot}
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

