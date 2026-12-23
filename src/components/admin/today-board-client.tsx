'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  Camera,
  CheckCircle2,
  Clock,
  MailPlus,
  MapPin,
  Send,
  Users,
  X,
} from 'lucide-react';
import { formatTimeRangeWib } from '@/domain/format';
import type { Booking, Company, Location, MailCategory, Room } from '@/domain/schemas';
import { compressRoomPhotoFile, optimizePhotoForBlobUpload } from '@/lib/compress-image';
import { checkInBookingAction, logIncomingMailAction } from '@/server/actions/admin';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FieldLabel, Input, SelectNative } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

const GANTT_START = 8 * 60; // 08:00
const GANTT_END = 20 * 60; // 20:00
const GANTT_SPAN = GANTT_END - GANTT_START; // 720 minutes
const HOURS_TICKS = [8, 10, 12, 14, 16, 18, 20];

export function TodayBoardClient({
  todayWib,
  locations,
  rooms,
  todayBookings,
  companies,
  useVercelBlob = false,
}: {
  todayWib: string;
  locations: Location[];
  rooms: Room[];
  todayBookings: Booking[];
  companies: Company[];
  useVercelBlob?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [selectedLocId, setSelectedLocId] = React.useState<string>('all');
  const [checkingInId, setCheckingInId] = React.useState<string | null>(null);

  // Fast Log Incoming Mail Form State
  const [mailCompanyId, setMailCompanyId] = React.useState(companies[0]?.id ?? 'comp-nusantara');
  const [mailLocationId, setMailLocationId] = React.useState('loc-kebon-sirih');
  const [mailCategory, setMailCategory] = React.useState<MailCategory>('government_tax');
  const [mailSender, setMailSender] = React.useState('');
  const [mailSubject, setMailSubject] = React.useState('');
  const [mailTracking, setMailTracking] = React.useState('');
  const [mailPhotoUrl, setMailPhotoUrl] = React.useState('');
  const [uploadingPhoto, setUploadingPhoto] = React.useState(false);
  const [loggingMail, setLoggingMail] = React.useState(false);
  const mailFileRef = React.useRef<HTMLInputElement | null>(null);

  const activeBookings = React.useMemo(
    () => todayBookings.filter((b) => b.status !== 'cancelled' && b.status !== 'expired'),
    [todayBookings],
  );

  // Compute occupancy % per location across 12 operating hours (08:00–20:00)
  const occupancyByLoc = React.useMemo(() => {
    return locations.map((loc) => {
      const locRooms = rooms.filter((r) => r.locationId === loc.id && r.active);
      const totalRoomMinutes = Math.max(1, locRooms.length * GANTT_SPAN);
      const bookedMinutes = activeBookings
        .filter((b) => b.locationId === loc.id)
        .reduce((sum, b) => sum + b.durationMinutes, 0);
      const pct = Math.min(100, Math.round((bookedMinutes / totalRoomMinutes) * 100));
      const count = activeBookings.filter((b) => b.locationId === loc.id).length;
      return { loc, pct, count, roomCount: locRooms.length };
    });
  }, [locations, rooms, activeBookings]);

  const filteredRooms =
    selectedLocId === 'all' ? rooms : rooms.filter((r) => r.locationId === selectedLocId);

  const handleCheckIn = async (bookingId: string) => {
    setCheckingInId(bookingId);
    try {
      const res = await checkInBookingAction(bookingId);
      if (!res.ok) {
        toast({ title: 'Check-in failed', description: res.error, variant: 'danger' });
        return;
      }
      toast({ title: 'Guest checked in', description: res.message, variant: 'success' });
      router.refresh();
    } finally {
      setCheckingInId(null);
    }
  };

  const handleMailPhotoFile = async (file: File | null) => {
    if (!file) return;
    setUploadingPhoto(true);
    try {
      if (useVercelBlob) {
        const uploadFile = await optimizePhotoForBlobUpload(file);
        const body = new FormData();
        body.append('file', uploadFile);
        body.append('folder', 'mail');
        const res = await fetch('/api/admin/upload', { method: 'POST', body });
        const data = (await res.json()) as {
          ok?: boolean;
          url?: string;
          fallbackRequired?: boolean;
          error?: string;
        };
        if (res.ok && data.ok && data.url) {
          setMailPhotoUrl(data.url);
          toast({
            title: 'Envelope photo uploaded',
            description: 'Hosted on Vercel Blob CDN — ready to attach.',
            variant: 'success',
          });
          return;
        }
        if (!data.fallbackRequired) {
          throw new Error(data.error ?? 'Could not upload envelope photo.');
        }
      }

      const compressed = await compressRoomPhotoFile(file);
      setMailPhotoUrl(compressed.dataUrl);
      toast({
        title: 'Envelope photo attached',
        description: `${compressed.kbSize} KB compressed photo ready.`,
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Photo upload failed',
        description: err instanceof Error ? err.message : 'Please try another image.',
        variant: 'danger',
      });
    } finally {
      setUploadingPhoto(false);
      if (mailFileRef.current) mailFileRef.current.value = '';
    }
  };

  const handleLogMail = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingMail(true);
    try {
      const res = await logIncomingMailAction({
        companyId: mailCompanyId,
        locationId: mailLocationId,
        category: mailCategory,
        sender: mailSender,
        subject: mailSubject,
        trackingNumber: mailTracking,
        photoUrl: mailPhotoUrl,
        envelopeVariant:
          mailCategory === 'bank'
            ? 'bank'
            : mailCategory === 'package'
              ? 'box'
              : mailCategory === 'courier'
                ? 'courier'
                : 'official',
      });
      if (!res.ok) {
        toast({ title: 'Could not log mail', description: res.error, variant: 'danger' });
        return;
      }
      setMailSender('');
      setMailSubject('');
      setMailTracking('');
      setMailPhotoUrl('');
      toast({
        title: 'Mail logged & tenant notified',
        description: res.message,
        variant: 'success',
      });
      router.refresh();
    } finally {
      setLoggingMail(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top KPI / Occupancy Strip per Location */}
      <div className="grid gap-4 md:grid-cols-3">
        {occupancyByLoc.map(({ loc, pct, count, roomCount }) => (
          <div
            key={loc.id}
            className="rounded-[20px] border border-neutral-200 bg-neutral-0 p-5"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-navy-900">
                <MapPin className="h-4 w-4 text-steel-600" />
                {loc.name}
              </span>
              <Badge variant="signal" className="font-lab">
                {pct}% occ.
              </Badge>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-mist-100">
              <div
                className="h-full rounded-full bg-signal-500 transition-all"
                style={{ width: `${Math.max(4, pct)}%` }}
              />
            </div>
            <p className="mt-2 font-lab text-xs text-slate-500">
              {count} meetings today across {roomCount} rooms · {loc.buildingName}
            </p>
          </div>
        ))}
      </div>

      {/* Main Split: Today Gantt Board (8 cols) + Fast Mail Logger (4 cols) */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* TODAY GANTT TIMELINE */}
        <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-5 sm:p-6 xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 pb-4">
            <div>
              <p className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
                TODAY BOARD · {todayWib} WIB
              </p>
              <h2 className="mt-0.5 text-lg font-bold text-navy-900">
                Live Room Timeline & Check-In
              </h2>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedLocId('all')}
                className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                  selectedLocId === 'all'
                    ? 'bg-navy-900 text-neutral-0'
                    : 'bg-cloud-50 text-slate-500 hover:bg-mist-100'
                }`}
              >
                All hubs
              </button>
              {locations.map((loc) => (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => setSelectedLocId(loc.id)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                    selectedLocId === loc.id
                      ? 'bg-navy-900 text-neutral-0'
                      : 'bg-cloud-50 text-slate-500 hover:bg-mist-100'
                  }`}
                >
                  {loc.shortName}
                </button>
              ))}
            </div>
          </div>

          {/* Mobile Room-by-Room Today Schedule (zero horizontal scroll) */}
          <div className="mt-4 space-y-2.5 md:hidden">
            {filteredRooms.map((room) => {
              const roomBookings = activeBookings.filter((b) => b.roomId === room.id);
              return (
                <div
                  key={room.id}
                  className="rounded-[14px] border border-neutral-200 bg-cloud-50 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-lab text-[10px] font-bold text-steel-600">{room.code}</p>
                      <p className="truncate text-sm font-bold text-navy-900">{room.name}</p>
                    </div>
                    <Badge variant={roomBookings.length > 0 ? 'signal' : 'neutral'}>
                      {roomBookings.length === 0
                        ? 'Open all day'
                        : `${roomBookings.length} booking${roomBookings.length > 1 ? 's' : ''}`}
                    </Badge>
                  </div>
                  {roomBookings.length > 0 ? (
                    <div className="mt-2.5 space-y-2">
                      {roomBookings.map((b) => (
                        <div
                          key={b.id}
                          className="flex items-center justify-between gap-2 rounded-[10px] border border-neutral-200 bg-neutral-0 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-lab text-[11px] font-bold text-steel-600">
                              {formatTimeRangeWib(b.startMinute, b.endMinute)}
                            </p>
                            <p className="truncate font-bold text-navy-900">{b.title}</p>
                            <p className="truncate text-[11px] text-slate-500">{b.bookerName}</p>
                          </div>
                          {b.status === 'checked_in' ? (
                            <Badge variant="success" className="shrink-0">
                              Checked in
                            </Badge>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={checkingInId === b.id}
                              onClick={() => void handleCheckIn(b.id)}
                            >
                              Check in
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          {/* Desktop Gantt Timeline Grid */}
          <div className="mt-4 hidden overflow-x-auto md:block">
            <div className="min-w-[660px]">
              {/* Time ruler */}
              <div className="mb-2 flex items-center pl-44">
                <div className="relative flex flex-1 justify-between font-lab text-[10px] font-bold text-slate-500">
                  {HOURS_TICKS.map((h) => (
                    <span key={h}>{String(h).padStart(2, '0')}:00</span>
                  ))}
                </div>
              </div>

              {/* Room Rows */}
              <div className="space-y-2">
                {filteredRooms.map((room) => {
                  const roomBookings = activeBookings.filter((b) => b.roomId === room.id);
                  return (
                    <div
                      key={room.id}
                      className="flex items-center gap-3 rounded-[12px] border border-neutral-200 bg-cloud-50 px-3 py-2"
                    >
                      <div className="w-40 shrink-0">
                        <p className="font-lab text-[10px] font-bold text-steel-600">{room.code}</p>
                        <p className="truncate text-xs font-bold text-navy-900">{room.name}</p>
                      </div>

                      <div className="relative h-10 flex-1 overflow-hidden rounded-[8px] border border-neutral-200 bg-neutral-0">
                        {/* Vertical guide lines */}
                        {[16.66, 33.33, 50, 66.66, 83.33].map((pct) => (
                          <span
                            key={pct}
                            style={{ left: `${pct}%` }}
                            className="absolute bottom-0 top-0 w-px bg-neutral-200/70"
                          />
                        ))}

                        {roomBookings.map((b) => {
                          const leftPct = Math.max(
                            0,
                            ((b.startMinute - GANTT_START) / GANTT_SPAN) * 100,
                          );
                          const widthPct = Math.min(
                            100 - leftPct,
                            (b.durationMinutes / GANTT_SPAN) * 100,
                          );
                          const checkedIn = b.status === 'checked_in';
                          return (
                            <div
                              key={b.id}
                              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                              title={`${b.title} · ${b.bookerName} (${formatTimeRangeWib(b.startMinute, b.endMinute)})`}
                              className={`absolute bottom-1 top-1 flex items-center justify-between gap-1 overflow-hidden rounded-[6px] px-2 text-[10px] font-bold ${
                                checkedIn
                                  ? 'bg-success text-neutral-0'
                                  : 'bg-signal-500 text-ink'
                              }`}
                            >
                              <span className="truncate">{b.title}</span>
                              {!checkedIn ? (
                                <button
                                  type="button"
                                  disabled={checkingInId === b.id}
                                  onClick={() => void handleCheckIn(b.id)}
                                  className="shrink-0 rounded bg-navy-900 px-1.5 py-0.5 font-lab text-[9px] text-neutral-0 hover:bg-navy-700 cursor-pointer"
                                >
                                  {checkingInId === b.id ? '…' : 'Check in'}
                                </button>
                              ) : (
                                <CheckCircle2 className="h-3 w-3 shrink-0" />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Today Check-In Queue List */}
          <div className="mt-6 border-t border-neutral-200 pt-4">
            <h3 className="text-sm font-bold text-navy-900">
              Today&apos;s arrivals ({activeBookings.length})
            </h3>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {activeBookings.slice(0, 8).map((b) => {
                const room = rooms.find((r) => r.id === b.roomId);
                return (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-2 rounded-[12px] border border-neutral-200 bg-cloud-50 p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-navy-900">{b.title}</p>
                      <p className="truncate text-slate-500">
                        {room?.code} · {b.bookerName} ·{' '}
                        <span className="inline-flex items-center gap-0.5">
                          <Users className="h-3 w-3" /> {b.attendees}
                        </span>
                      </p>
                      <p className="font-lab text-[10px] text-steel-600">
                        <Clock className="mr-1 inline h-3 w-3" />
                        {formatTimeRangeWib(b.startMinute, b.endMinute)}
                      </p>
                    </div>
                    {b.status === 'checked_in' ? (
                      <Badge variant="success">Checked in</Badge>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={checkingInId === b.id}
                        onClick={() => void handleCheckIn(b.id)}
                      >
                        Check in
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* FAST LOG INCOMING MAIL FORM (NO MORE WHATSAPP UPDATES!) */}
        <aside className="xl:col-span-4">
          <div className="sticky top-22 rounded-[22px] border border-signal-500/60 bg-navy-800 p-6 text-neutral-0 shadow-[var(--shadow-floating)]">
            <div className="flex items-center gap-2 text-signal-500">
              <MailPlus className="h-5 w-5" />
              <span className="font-lab text-xs font-bold uppercase tracking-wider">
                INSTANT MAILROOM LOGGER
              </span>
            </div>
            <h2 className="mt-1.5 text-lg font-extrabold">Log incoming mail</h2>
            <p className="mt-1 text-xs text-neutral-300">
              Instantly pushes a bell notification, mail-drop entry, and Demo Inbox email to the
              tenant&apos;s portal — zero WhatsApp chasing.
            </p>

            <form
              onSubmit={(e) => void handleLogMail(e)}
              className="mt-5 space-y-3.5"
              data-testid="admin-log-mail-form"
            >
              <div>
                <FieldLabel htmlFor="adm-mail-company" className="text-neutral-200">
                  Tenant company
                </FieldLabel>
                <SelectNative
                  id="adm-mail-company"
                  value={mailCompanyId}
                  onChange={(e) => setMailCompanyId(e.target.value)}
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </SelectNative>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <FieldLabel htmlFor="adm-mail-loc" className="text-neutral-200">
                    Hub desk
                  </FieldLabel>
                  <SelectNative
                    id="adm-mail-loc"
                    value={mailLocationId}
                    onChange={(e) => setMailLocationId(e.target.value)}
                  >
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.shortName}
                      </option>
                    ))}
                  </SelectNative>
                </div>

                <div>
                  <FieldLabel htmlFor="adm-mail-cat" className="text-neutral-200">
                    Type
                  </FieldLabel>
                  <SelectNative
                    id="adm-mail-cat"
                    value={mailCategory}
                    onChange={(e) => setMailCategory(e.target.value as MailCategory)}
                  >
                    <option value="government_tax">Gov / Tax</option>
                    <option value="bank">Bank</option>
                    <option value="letter">Letter</option>
                    <option value="package">Package</option>
                    <option value="courier">Courier</option>
                  </SelectNative>
                </div>
              </div>

              <div>
                <FieldLabel htmlFor="adm-mail-sender" className="text-neutral-200">
                  Sender
                </FieldLabel>
                <Input
                  id="adm-mail-sender"
                  required
                  value={mailSender}
                  onChange={(e) => setMailSender(e.target.value)}
                  placeholder="e.g. KPP Pratama Menteng / BCA"
                />
              </div>

              <div>
                <FieldLabel htmlFor="adm-mail-subject" className="text-neutral-200">
                  Item description
                </FieldLabel>
                <Input
                  id="adm-mail-subject"
                  required
                  value={mailSubject}
                  onChange={(e) => setMailSubject(e.target.value)}
                  placeholder="e.g. Official Tax Notice (SPT 2026)"
                />
              </div>

              <div>
                <FieldLabel htmlFor="adm-mail-tracking" className="text-neutral-200">
                  Tracking / Resi (optional)
                </FieldLabel>
                <Input
                  id="adm-mail-tracking"
                  value={mailTracking}
                  onChange={(e) => setMailTracking(e.target.value)}
                  placeholder="JNE-88291033"
                />
              </div>

              <div>
                <FieldLabel htmlFor="adm-mail-photo" className="text-neutral-200">
                  Envelope / package photo (optional)
                </FieldLabel>
                <input
                  ref={mailFileRef}
                  id="adm-mail-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={(e) => void handleMailPhotoFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
                {mailPhotoUrl ? (
                  <div className="relative overflow-hidden rounded-[12px] border border-signal-500/60 bg-navy-950">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={mailPhotoUrl}
                      alt="Uploaded envelope preview"
                      className="h-28 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setMailPhotoUrl('')}
                      aria-label="Remove envelope photo"
                      className="absolute right-2 top-2 rounded-full bg-navy-950/90 p-1 text-neutral-0 hover:bg-danger cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => mailFileRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2 rounded-[10px] border border-dashed border-line-400 bg-navy-900/60 px-3 py-2.5 text-xs font-semibold text-neutral-200 transition-colors hover:border-signal-500 hover:text-signal-500 cursor-pointer"
                  >
                    <Camera className="h-4 w-4 text-signal-500" />
                    {uploadingPhoto
                      ? 'Uploading photo…'
                      : useVercelBlob
                        ? 'Attach envelope photo (Vercel Blob)'
                        : 'Attach envelope photo'}
                  </button>
                )}
              </div>

              <Button
                type="submit"
                size="lg"
                variant="primary"
                disabled={loggingMail || uploadingPhoto}
                className="w-full"
                data-testid="admin-log-mail-submit"
              >
                <Send className="h-4 w-4" />
                {loggingMail ? 'Delivering signal…' : 'Log mail & notify tenant'}
              </Button>
            </form>
          </div>
        </aside>
      </div>
    </div>
  );
}

