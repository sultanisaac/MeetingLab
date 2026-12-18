import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  Building2,
  CalendarClock,
  MailCheck,
  MapPin,
  TrainFront,
  Quote,
  CheckCircle2,
} from 'lucide-react';
import { computeDailyAvailability, findNextAvailableHourLabel } from '@/domain/availability';
import { getJakartaNowParts } from '@/domain/format';
import { getDictionary } from '@/i18n';
import { getRepositories } from '@/server/repositories';
import { getAppConfig } from '@/server/config';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  BlueprintGrid,
  CountUpStat,
  MagneticWrap,
  MailDropBadge,
  SignalPulse,
} from '@/components/motion/blueprint-signal';
import {
  LiveFloorplanHero,
  type FloorplanRoomNode,
} from '@/components/motion/live-floorplan-hero';
import { LiveAvailabilityWidget } from '@/components/marketing/live-availability-widget';
import { PricingSection } from '@/components/marketing/pricing-section';
import { PortalPreviewMock } from '@/components/marketing/portal-preview-mock';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const copy = getDictionary('en').marketing;
  const config = getAppConfig();
  const repos = await getRepositories();
  const todayWib = getJakartaNowParts().dateWib;

  const [locations, rooms, plans, todayBookings] = await Promise.all([
    repos.locations.listAll(),
    repos.rooms.listAll(),
    repos.plans.listAll(),
    repos.bookings.listByDate(todayWib),
  ]);

  const activeStatuses = new Set(['confirmed', 'checked_in', 'completed']);
  const kebonSirihRooms = rooms.filter((r) => r.locationId === 'loc-kebon-sirih');

  const floorplanNodes: FloorplanRoomNode[] = await Promise.all(
    kebonSirihRooms.map(async (room) => {
      const roomBookings = todayBookings
        .filter((b) => b.roomId === room.id && activeStatuses.has(b.status))
        .map((b) => ({ startMinute: b.startMinute, endMinute: b.endMinute }));
      const holds = await repos.holds.listActiveSlotsForRoomDate(room.id, todayWib);
      const blocked = await repos.rooms.getBlockedSlots(room.id, todayWib);
      const avail = computeDailyAvailability({
        dateWib: todayWib,
        bookedRanges: roomBookings,
        activeHolds: holds.map((h) => ({ slotKey: h.slotKey, userId: h.userId })),
        blockedSlots: blocked,
      });
      return {
        id: room.id,
        slug: room.slug,
        code: room.code,
        name: room.name,
        capacity: room.capacity,
        hourlyRateIdr: room.hourlyRateIdr,
        nextFreeSlot: findNextAvailableHourLabel(avail) ?? 'Tomorrow 08:00 WIB',
        zone: room.floorPosition.zone,
        x: room.floorPosition.x,
        y: room.floorPosition.y,
        w: room.floorPosition.w,
        h: room.floorPosition.h,
      };
    }),
  );

  // Initial availability for the Home Live Availability Widget (default: Boardroom B Meridian)
  const defaultPreviewRoom = rooms.find((r) => r.id === 'room-kbs-03') ?? rooms[0];
  const initialRoomBookings = todayBookings
    .filter((b) => b.roomId === defaultPreviewRoom.id && activeStatuses.has(b.status))
    .map((b) => ({ startMinute: b.startMinute, endMinute: b.endMinute }));
  const initialRoomHolds = await repos.holds.listActiveSlotsForRoomDate(
    defaultPreviewRoom.id,
    todayWib,
  );
  const initialRoomBlocks = await repos.rooms.getBlockedSlots(defaultPreviewRoom.id, todayWib);
  const initialSlots = computeDailyAvailability({
    dateWib: todayWib,
    bookedRanges: initialRoomBookings,
    activeHolds: initialRoomHolds.map((h) => ({ slotKey: h.slotKey, userId: h.userId })),
    blockedSlots: initialRoomBlocks,
  });

  // JSON-LD Structured Data (LocalBusiness + Product Offers)
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: 'MeetingLab Central Jakarta',
    description:
      'Virtual Office plans, hourly meeting rooms, and digital mailroom operations across Menteng, Kebon Sirih, and Thamrin in Central Jakarta.',
    url: config.appUrl,
    areaServed: 'Jakarta Pusat, DKI Jakarta, Indonesia',
    priceRange: 'Rp 90.000 - Rp 12.500.000',
    makesOffer: plans.map((plan) => ({
      '@type': 'Offer',
      name: `${plan.name} Virtual Office`,
      price: plan.monthlyPriceIdr,
      priceCurrency: 'IDR',
      availability: 'https://schema.org/InStock',
    })),
  };

  const serviceIcons = [Building2, CalendarClock, MailCheck];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* 1. HERO SECTION (DEEP NAVY + BLUEPRINT GRID + LIVE FLOORPLAN) */}
      <section className="relative overflow-hidden bg-navy-800 text-neutral-0">
        <BlueprintGrid />
        <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 sm:pb-24 sm:pt-16 lg:pt-20">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Hero Copy */}
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-line-400/70 bg-navy-950/75 px-3.5 py-1.5">
                <SignalPulse size="xs" />
                <span className="font-lab text-[11px] font-semibold tracking-wider text-signal-500">
                  {copy.hero.eyebrow}
                </span>
              </div>

              <h1 className="mt-5 text-display text-neutral-0">{copy.hero.headline}</h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-neutral-200 sm:text-lg">
                {copy.hero.subheadline}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <MagneticWrap>
                  <Button asChild size="lg" variant="primary" className="shadow-[var(--shadow-floating)]">
                    <Link href="/book">
                      {copy.hero.primaryCta}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </MagneticWrap>
                <Button asChild size="lg" variant="outlineDark">
                  <Link href="/pricing">{copy.hero.secondaryCta}</Link>
                </Button>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-neutral-300">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-signal-500" />
                  Instant Xendit QRIS & VA
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-signal-500" />
                  20% member rate on rooms
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-signal-500" />
                  10-min checkout slot lock
                </span>
              </div>
            </div>

            {/* Interactive Blueprint Floorplan Hero */}
            <div className="lg:col-span-6">
              <LiveFloorplanHero rooms={floorplanNodes} />
            </div>
          </div>
        </div>
      </section>

      {/* 2. TRUST STATS STRIP (NAVY-950) */}
      <section className="border-y border-line-400/40 bg-navy-950 text-neutral-0">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-8 sm:px-6 lg:grid-cols-4">
          {copy.stats.map((stat) => (
            <div key={stat.label} className="border-l border-line-400/40 pl-4 first:border-l-0 first:pl-0">
              <p className="text-2xl font-extrabold text-signal-500 sm:text-3xl">
                <CountUpStat
                  target={stat.value}
                  suffix={stat.suffix}
                  decimals={Number.isInteger(stat.value) ? 0 : 1}
                />
              </p>
              <p className="mt-1 text-xs font-medium text-neutral-300 sm:text-sm">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. THREE CORE SERVICES (LIGHT CLOUD-50) */}
      <section className="bg-cloud-50 py-16 sm:py-22">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <span className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
              OPERATING SYSTEM FOR CENTRAL JAKARTA COMPANIES
            </span>
            <h2 className="mt-2 text-h2 text-navy-900">
              Three workspace pillars, engineered to run from one login
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {copy.services.map((service, idx) => {
              const Icon = serviceIcons[idx] ?? Building2;
              return (
                <div
                  key={service.code}
                  className="flex flex-col justify-between rounded-[22px] border border-neutral-200 bg-neutral-0 p-6 sm:p-7"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-navy-800 text-signal-500">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="font-lab text-xs font-bold text-neutral-500">
                        {service.code}
                      </span>
                    </div>
                    <h3 className="mt-5 text-h3 text-navy-900">{service.title}</h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-500">
                      {service.description}
                    </p>
                  </div>
                  <Link
                    href={service.href}
                    className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-steel-600 transition-colors hover:text-navy-900"
                  >
                    {service.cta}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. HOW IT WORKS — 4 ANIMATED STEPS (DEEP NAVY-700) */}
      <section className="bg-navy-700 py-16 text-neutral-0 sm:py-22">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <span className="font-lab text-xs font-bold uppercase tracking-wider text-signal-500">
                THE MEETINGLAB EXPERIMENT
              </span>
              <h2 className="mt-2 text-h2 text-neutral-0">
                From plan selection to live mail alerts in four disciplined steps
              </h2>
            </div>
            <MailDropBadge count={3} label="Live Mail Drop Signal" dark />
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {copy.howItWorks.map((item) => (
              <div
                key={item.step}
                className="relative rounded-[20px] border border-line-400/60 bg-navy-800/80 p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="font-lab text-2xl font-extrabold text-signal-500">
                    {item.step}
                  </span>
                  <span className="rounded-full border border-line-400/70 bg-navy-950 px-2.5 py-0.5 font-lab text-[10px] font-bold tracking-wider text-neutral-200">
                    {item.code}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-neutral-0">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-300">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. LIVE AVAILABILITY PREVIEW WIDGET (LIGHT MIST-100) */}
      <section className="bg-mist-100 py-16 sm:py-22">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <LiveAvailabilityWidget
            rooms={rooms}
            locations={locations}
            todayWib={todayWib}
            initialRoomId={defaultPreviewRoom.id}
            initialSlots={initialSlots}
          />
        </div>
      </section>

      {/* 6. THREE CENTRAL JAKARTA LOCATIONS (LIGHT CLOUD-50) */}
      <section className="bg-cloud-50 py-16 sm:py-22">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
                JAKARTA PUSAT FOOTPRINT
              </span>
              <h2 className="mt-2 text-h2 text-navy-900">
                Three transit-linked Central Jakarta addresses
              </h2>
            </div>
            <Button variant="outline" asChild>
              <Link href="/locations">
                Explore transit map
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-12">
            <div className="overflow-hidden rounded-[22px] border border-neutral-200 bg-navy-950 lg:col-span-5">
              <div className="relative h-64 w-full lg:h-full">
                <Image
                  src="/images/jakarta-map.svg"
                  alt="Central Jakarta transit map showing MeetingLab Menteng, Kebon Sirih, and Thamrin hubs"
                  fill
                  sizes="(max-width: 1024px) 100vw, 42vw"
                  className="object-cover"
                />
              </div>
            </div>

            <div className="grid gap-4 lg:col-span-7">
              {locations.map((loc) => {
                const count = rooms.filter((r) => r.locationId === loc.id).length;
                return (
                  <div
                    key={loc.id}
                    className="flex flex-col justify-between gap-4 rounded-[20px] border border-neutral-200 bg-neutral-0 p-5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-bold text-navy-900">{loc.name}</h3>
                        <Badge variant="signal">{count} rooms</Badge>
                      </div>
                      <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-steel-600">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        {loc.buildingName} · {loc.streetAddress}
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {loc.transit.map((t) => (
                          <span
                            key={t.station}
                            className="inline-flex items-center gap-1 rounded-full bg-cloud-50 px-2.5 py-0.5 font-lab text-[11px] text-navy-900 border border-neutral-200"
                          >
                            <TrainFront className="h-3 w-3 text-steel-600" />
                            {t.station} ({t.walkMinutes}m)
                          </span>
                        ))}
                      </div>
                    </div>
                    <Button variant="outline" size="sm" asChild className="shrink-0">
                      <Link href={`/rooms?location=${loc.id}`}>See rooms</Link>
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 7. PRICING TEASER WITH ODOMETER ROLL (LIGHT MIST-100) */}
      <section className="bg-mist-100 py-16 sm:py-22">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
              TRANSPARENT IDR SUBSCRIPTIONS
            </span>
            <h2 className="mt-2 text-h2 text-navy-900">
              SaaS-grade Virtual Office plans built for growing PTs
            </h2>
            <p className="mt-2.5 text-sm text-slate-500">
              No opaque broker fees. Pick a plan, activate your Central Jakarta address online, and
              manage billing on autopilot with Xendit.
            </p>
          </div>

          <div className="mt-8">
            <PricingSection plans={plans} compact />
          </div>
        </div>
      </section>

      {/* 8. PORTAL PREVIEW MOCK (DEEP NAVY-800) */}
      <section className="bg-navy-800 py-16 text-neutral-0 sm:py-22">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-10 max-w-2xl">
            <span className="font-lab text-xs font-bold uppercase tracking-wider text-signal-500">
              TENANT PORTAL PREVIEW
            </span>
            <h2 className="mt-2 text-h2 text-neutral-0">
              Your mailroom, booking quota, and Xendit invoices in one command view
            </h2>
            <p className="mt-2.5 text-sm text-neutral-300">
              Try triggering a live mail drop below—or sign in with one click using our demo tenant
              account to interact with the real portal.
            </p>
          </div>
          <PortalPreviewMock />
        </div>
      </section>

      {/* 9. TESTIMONIALS & FAQ (LIGHT CLOUD-50) */}
      <section className="bg-cloud-50 py-16 sm:py-22">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <span className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
              BUILT FOR JAKARTA OPERATORS
            </span>
            <h2 className="mt-2 text-h2 text-navy-900">
              Why founders & legal ops move to MeetingLab
            </h2>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {copy.testimonials.map((item) => (
              <figure
                key={item.author}
                className="flex flex-col justify-between rounded-[20px] border border-neutral-200 bg-neutral-0 p-6"
              >
                <div>
                  <Quote className="h-6 w-6 text-signal-600" />
                  <blockquote className="mt-3 text-sm leading-relaxed text-navy-900">
                    “{item.quote}”
                  </blockquote>
                </div>
                <figcaption className="mt-5 border-t border-neutral-200 pt-4">
                  <p className="text-sm font-bold text-navy-900">{item.author}</p>
                  <p className="text-xs text-slate-500">
                    {item.role} · {item.company}
                  </p>
                  <span className="mt-1.5 inline-block font-lab text-[10px] font-semibold uppercase tracking-wider text-steel-600">
                    MeetingLab {item.location}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>

          {/* FAQ Accordion */}
          <div className="mt-16 grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <span className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
                FREQUENT QUESTIONS
              </span>
              <h2 className="mt-2 text-h2 text-navy-900">Straight answers on domicile, quota & tax</h2>
              <p className="mt-3 text-sm text-slate-500">
                Still weighing a Central Jakarta Virtual Office or team meeting block? Book a 20-minute
                walkthrough at any hub.
              </p>
              <Button variant="outline" asChild className="mt-5">
                <Link href="/contact">Talk to our Jakarta team</Link>
              </Button>
            </div>
            <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 px-6 py-2 lg:col-span-8">
              <Accordion type="single" collapsible defaultValue="faq-0">
                {copy.faqs.map((faq, i) => (
                  <AccordionItem key={faq.q} value={`faq-${i}`}>
                    <AccordionTrigger>{faq.q}</AccordionTrigger>
                    <AccordionContent>{faq.a}</AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </div>
        </div>
      </section>

      {/* 10. FINAL CTA BAND (DEEP NAVY-900) */}
      <section className="relative overflow-hidden bg-navy-900 py-16 text-neutral-0 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-signal-500/40 bg-signal-500/15 px-3.5 py-1 font-lab text-xs font-bold text-signal-500">
            BOOK THE ROOM. SEAL THE DEAL.
          </span>
          <h2 className="mt-4 text-h1 text-neutral-0">
            Ready to put your Jakarta office on one login?
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-base text-neutral-300">
            Book an hourly boardroom in 60 seconds, activate a Virtual Office tier with mock Xendit
            checkout, or explore the live Tenant Portal & Admin Console right now.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Button asChild size="lg" variant="primary">
              <Link href="/book">
                Book a meeting room
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outlineDark">
              <Link href="/login">Launch interactive demo login</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}

