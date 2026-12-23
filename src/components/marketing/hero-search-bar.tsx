'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  Building2,
  Calendar,
  MapPin,
  Search,
  Sparkles,
  Users,
  Presentation,
  ArrowUpRight,
} from 'lucide-react';
import type { BillingCycle, Location, Plan, PlanId, Room } from '@/domain/schemas';
import { formatIDR } from '@/domain/format';
import { getDictionary, type SupportedLocale } from '@/i18n';
import { Button } from '@/components/ui/button';

type SearchTab = 'rooms' | 'virtual_office' | 'event_lab';

export function HeroSearchBar({
  locations,
  rooms,
  plans,
  todayWib,
  locale = 'en',
}: {
  locations: Location[];
  rooms: Room[];
  plans: Plan[];
  todayWib: string;
  locale?: SupportedLocale;
}) {
  const router = useRouter();
  const t = getDictionary(locale).pages.heroSearch;
  const [tab, setTab] = React.useState<SearchTab>('rooms');

  // Meeting Rooms state
  const [locationId, setLocationId] = React.useState<string>('all');
  const [capacity, setCapacity] = React.useState<number>(0);
  const [dateWib, setDateWib] = React.useState<string>(todayWib);

  // Virtual Office state
  const [voLocationId, setVoLocationId] = React.useState<string>('loc-kebon-sirih');
  const [voPlanId, setVoPlanId] = React.useState<PlanId>('business');
  const [voCycle, setVoCycle] = React.useState<BillingCycle>('yearly');

  // Event Lab state
  const [eventRoomId, setEventRoomId] = React.useState<string>('room-thm-04');
  const [eventDate, setEventDate] = React.useState<string>(todayWib);

  const eventRooms = React.useMemo(
    () => rooms.filter((r) => r.capacity >= 16 && r.active),
    [rooms],
  );

  const handleSearchRooms = (e: React.FormEvent) => {
    e.preventDefault();
    // If a specific hub AND capacity tier are chosen, jump right into /book with the matching room
    if (locationId !== 'all' && capacity > 0) {
      const match = rooms.find(
        (r) => r.locationId === locationId && r.capacity >= capacity && r.active,
      );
      if (match) {
        router.push(`/book?room=${match.id}&date=${encodeURIComponent(dateWib)}`);
        return;
      }
    }
    const qs = new URLSearchParams();
    if (locationId !== 'all') qs.set('location', locationId);
    if (capacity > 0) qs.set('capacity', String(capacity));
    if (dateWib) qs.set('date', dateWib);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    router.push(`/rooms${suffix}`);
  };

  const handleVirtualOfficeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(
      `/checkout/plan/${voPlanId}?cycle=${voCycle}&location=${encodeURIComponent(voLocationId)}`,
    );
  };

  const handleEventSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(`/book?room=${encodeURIComponent(eventRoomId)}&date=${encodeURIComponent(eventDate)}`);
  };

  const tabs: Array<{ id: SearchTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'rooms', label: t.tabs.rooms, icon: Users },
    { id: 'virtual_office', label: t.tabs.virtualOffice, icon: Building2 },
    { id: 'event_lab', label: t.tabs.eventLab, icon: Presentation },
  ];

  const quickChips = [
    { label: 'Boardrooms (8 pax)', href: '/rooms?capacity=8' },
    { label: 'Near MRT Bundaran HI', href: '/rooms?location=loc-thamrin' },
    { label: 'Kebon Sirih Flagship', href: '/rooms?location=loc-kebon-sirih' },
    { label: 'Menteng Diplomatic', href: '/rooms?location=loc-menteng' },
    { label: 'Business Plan · Rp 650k/mo', href: '/checkout/plan/business?cycle=monthly' },
  ];

  return (
    <div className="w-full" data-testid="hero-workspace-search">
      {/* Floating White Workspace Finder Card */}
      <div className="overflow-hidden rounded-[22px] border border-neutral-200/90 bg-neutral-0 ring-1 ring-ink/5 shadow-[0_22px_50px_-14px_rgba(13,19,24,0.22)]">
        {/* Top Segmented Service Tabs */}
        <div
          role="tablist"
          aria-label="Workspace service type"
          className="flex items-center gap-1 overflow-x-auto border-b border-neutral-200 bg-cloud-50/80 px-3 pt-2.5 sm:px-5"
        >
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                data-testid={`hero-tab-${item.id}`}
                className={`relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 py-2.5 text-xs font-bold transition-colors sm:gap-2 sm:px-4 sm:text-sm cursor-pointer ${
                  active ? 'text-navy-900' : 'text-slate-500 hover:text-navy-900'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-steel-600' : 'text-neutral-500'}`} />
                <span>{item.label}</span>
                {active ? (
                  <motion.span
                    layoutId="hero-search-tab-underline"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-x-0 bottom-0 h-[3px] rounded-t-full bg-signal-500"
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Meeting Rooms Search */}
        {tab === 'rooms' ? (
          <form
            onSubmit={handleSearchRooms}
            className="grid gap-3 p-4 sm:p-5 lg:grid-cols-12 lg:items-end lg:gap-3"
          >
            <div className="lg:col-span-4">
              <label
                htmlFor="hero-room-loc"
                className="mb-1.5 flex items-center gap-1.5 font-lab text-[11px] font-bold uppercase tracking-wider text-slate-500"
              >
                <MapPin className="h-3.5 w-3.5 text-steel-600" />
                {t.hubLabel}
              </label>
              <select
                id="hero-room-loc"
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                className="h-11 w-full rounded-[10px] border border-neutral-300 bg-cloud-50 px-3 text-sm font-semibold text-navy-900 transition-colors focus-visible:border-navy-800 focus-visible:bg-neutral-0"
              >
                <option value="all">{t.allHubs}</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.shortName} — {loc.buildingName}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3">
              <label
                htmlFor="hero-room-cap"
                className="mb-1.5 flex items-center gap-1.5 font-lab text-[11px] font-bold uppercase tracking-wider text-slate-500"
              >
                <Users className="h-3.5 w-3.5 text-steel-600" />
                {t.capacityLabel}
              </label>
              <select
                id="hero-room-cap"
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="h-11 w-full rounded-[10px] border border-neutral-300 bg-cloud-50 px-3 text-sm font-semibold text-navy-900 transition-colors focus-visible:border-navy-800 focus-visible:bg-neutral-0"
              >
                <option value={0}>{t.anySize}</option>
                <option value={2}>Focus Pod (2 pax · Rp 90k/h)</option>
                <option value={4}>Huddle Room (4 pax · Rp 150k/h)</option>
                <option value={8}>Boardroom (8 pax · Rp 275k/h)</option>
                <option value={16}>Pitch Theater (16 pax · Rp 450k/h)</option>
              </select>
            </div>

            <div className="lg:col-span-3">
              <label
                htmlFor="hero-room-date"
                className="mb-1.5 flex items-center gap-1.5 font-lab text-[11px] font-bold uppercase tracking-wider text-slate-500"
              >
                <Calendar className="h-3.5 w-3.5 text-steel-600" />
                {t.dateLabel}
              </label>
              <input
                id="hero-room-date"
                type="date"
                min={todayWib}
                value={dateWib}
                onChange={(e) => setDateWib(e.target.value)}
                className="h-11 w-full rounded-[10px] border border-neutral-300 bg-cloud-50 px-3 font-lab text-sm font-semibold text-navy-900 transition-colors focus-visible:border-navy-800 focus-visible:bg-neutral-0"
              />
            </div>

            <div className="lg:col-span-2">
              <Button
                type="submit"
                size="lg"
                variant="primary"
                className="h-11 w-full"
                data-testid="hero-search-submit"
              >
                <Search className="h-4 w-4" />
                {t.findRoom}
              </Button>
            </div>
          </form>
        ) : null}

        {/* Tab 2: Virtual Office Plan Finder */}
        {tab === 'virtual_office' ? (
          <form
            onSubmit={handleVirtualOfficeSubmit}
            className="grid gap-3 p-4 sm:p-5 lg:grid-cols-12 lg:items-end lg:gap-3"
          >
            <div className="lg:col-span-4">
              <label
                htmlFor="hero-vo-loc"
                className="mb-1.5 flex items-center gap-1.5 font-lab text-[11px] font-bold uppercase tracking-wider text-slate-500"
              >
                <MapPin className="h-3.5 w-3.5 text-steel-600" />
                {t.voHubLabel}
              </label>
              <select
                id="hero-vo-loc"
                value={voLocationId}
                onChange={(e) => setVoLocationId(e.target.value)}
                className="h-11 w-full rounded-[10px] border border-neutral-300 bg-cloud-50 px-3 text-sm font-semibold text-navy-900"
              >
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name} — {loc.district}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-4">
              <label
                htmlFor="hero-vo-plan"
                className="mb-1.5 flex items-center gap-1.5 font-lab text-[11px] font-bold uppercase tracking-wider text-slate-500"
              >
                <Sparkles className="h-3.5 w-3.5 text-steel-600" />
                {t.voTierLabel}
              </label>
              <select
                id="hero-vo-plan"
                value={voPlanId}
                onChange={(e) => setVoPlanId(e.target.value as PlanId)}
                className="h-11 w-full rounded-[10px] border border-neutral-300 bg-cloud-50 px-3 text-sm font-semibold text-navy-900"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} —{' '}
                    {formatIDR(voCycle === 'yearly' ? p.yearlyPriceIdr : p.monthlyPriceIdr)}/
                    {voCycle === 'yearly' ? 'yr' : 'mo'}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="hero-vo-cycle"
                className="mb-1.5 block font-lab text-[11px] font-bold uppercase tracking-wider text-slate-500"
              >
                {t.billingCycleLabel}
              </label>
              <select
                id="hero-vo-cycle"
                value={voCycle}
                onChange={(e) => setVoCycle(e.target.value as BillingCycle)}
                className="h-11 w-full rounded-[10px] border border-neutral-300 bg-cloud-50 px-3 text-sm font-semibold text-navy-900"
              >
                <option value="yearly">{t.yearlyOption}</option>
                <option value="monthly">{t.monthlyOption}</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <Button type="submit" size="lg" variant="primary" className="h-11 w-full">
                {t.activateBtn}
                <ArrowUpRight className="h-4 w-4" />
              </Button>
            </div>
          </form>
        ) : null}

        {/* Tab 3: Event Lab & Pitch Theater */}
        {tab === 'event_lab' ? (
          <form
            onSubmit={handleEventSubmit}
            className="grid gap-3 p-4 sm:p-5 lg:grid-cols-12 lg:items-end lg:gap-3"
          >
            <div className="lg:col-span-6">
              <label
                htmlFor="hero-event-room"
                className="mb-1.5 flex items-center gap-1.5 font-lab text-[11px] font-bold uppercase tracking-wider text-slate-500"
              >
                <Presentation className="h-3.5 w-3.5 text-steel-600" />
                {t.eventSpaceLabel}
              </label>
              <select
                id="hero-event-room"
                value={eventRoomId}
                onChange={(e) => setEventRoomId(e.target.value)}
                className="h-11 w-full rounded-[10px] border border-neutral-300 bg-cloud-50 px-3 text-sm font-semibold text-navy-900"
              >
                {eventRooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.capacity} pax · {formatIDR(r.hourlyRateIdr)}/h)
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3">
              <label
                htmlFor="hero-event-date"
                className="mb-1.5 flex items-center gap-1.5 font-lab text-[11px] font-bold uppercase tracking-wider text-slate-500"
              >
                <Calendar className="h-3.5 w-3.5 text-steel-600" />
                {t.eventDateLabel}
              </label>
              <input
                id="hero-event-date"
                type="date"
                min={todayWib}
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="h-11 w-full rounded-[10px] border border-neutral-300 bg-cloud-50 px-3 font-lab text-sm font-semibold text-navy-900"
              />
            </div>

            <div className="lg:col-span-3">
              <Button type="submit" size="lg" variant="primary" className="h-11 w-full">
                <Search className="h-4 w-4" />
                {t.checkEventSlots}
              </Button>
            </div>
          </form>
        ) : null}
      </div>

      {/* Quick Filter Pills Row (vOffice Marketplace Style) */}
      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        <span className="font-lab text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          {t.popularLabel}
        </span>
        {quickChips.map((chip) => (
          <Link
            key={chip.label}
            href={chip.href}
            prefetch={false}
            className="rounded-full border border-neutral-200 bg-neutral-0 px-3 py-1 text-xs font-semibold text-navy-900 transition-colors hover:border-signal-500 hover:bg-signal-100"
          >
            {chip.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

