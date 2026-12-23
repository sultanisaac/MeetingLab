import Link from 'next/link';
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
import { addDaysToDateWib, formatIDR, getJakartaNowParts } from '@/domain/format';
import { getDictionary } from '@/i18n';
import { getServerLocale } from '@/i18n/server';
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
  MailDropBadge,
} from '@/components/motion/blueprint-signal';
import {
  LiveFloorplanHero,
  type FloorplanRoomNode,
} from '@/components/motion/live-floorplan-hero';
import { HeroMediaBackground } from '@/components/marketing/hero-media-background';
import { HeroSearchBar } from '@/components/marketing/hero-search-bar';
import { JakartaGoogleMap } from '@/components/marketing/jakarta-google-map';
import { LiveAvailabilityWidget } from '@/components/marketing/live-availability-widget';
import { PricingSection } from '@/components/marketing/pricing-section';
import { PortalPreviewMock } from '@/components/marketing/portal-preview-mock';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const locale = await getServerLocale();
  const dict = getDictionary(locale);
  const copy = dict.marketing;
  const sec = dict.pages.homeSections;
  const config = getAppConfig();
  const repos = await getRepositories();
  const nowParts = getJakartaNowParts();
  const todayWib = nowParts.dateWib;
  // After 18:30 WIB, default the Home availability preview to Tomorrow so clients always see open slots
  const previewDateWib =
    nowParts.minuteOfDay >= 18 * 60 + 30 ? addDaysToDateWib(todayWib, 1) : todayWib;

  const [locations, rooms, plans, todayBookings, tomorrowBookings] = await Promise.all([
    repos.locations.listAll(),
    repos.rooms.listAll(),
    repos.plans.listAll(),
    repos.bookings.listByDate(todayWib),
    previewDateWib !== todayWib ? repos.bookings.listByDate(previewDateWib) : Promise.resolve(null),
  ]);

  const activeStatuses = new Set(['confirmed', 'checked_in', 'completed']);
  const kebonSirihRooms = rooms.filter((r) => r.locationId === 'loc-kebon-sirih');
  const defaultPreviewRoom = rooms.find((r) => r.id === 'room-kbs-03') ?? rooms[0];

  const signalRoomIds = Array.from(
    new Set([...kebonSirihRooms.map((r) => r.id), defaultPreviewRoom.id]),
  );
  const signalsByRoom = await repos.getDaySignalsForRooms(signalRoomIds, todayWib);

  const floorplanNodes: FloorplanRoomNode[] = kebonSirihRooms.map((room) => {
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
  });

  // Initial availability for the Live Availability Preview Widget (auto-shifts to Tomorrow in evening WIB)
  const previewBookingsSource = tomorrowBookings ?? todayBookings;
  const previewSignalsMap =
    previewDateWib === todayWib
      ? signalsByRoom
      : await repos.getDaySignalsForRooms([defaultPreviewRoom.id], previewDateWib);
  const initialRoomBookings = previewBookingsSource
    .filter((b) => b.roomId === defaultPreviewRoom.id && activeStatuses.has(b.status))
    .map((b) => ({ startMinute: b.startMinute, endMinute: b.endMinute }));
  const initialSignals = previewSignalsMap[defaultPreviewRoom.id] ?? { holds: [], blockedSlots: [] };
  const initialSlots = computeDailyAvailability({
    dateWib: previewDateWib,
    bookedRanges: initialRoomBookings,
    activeHolds: initialSignals.holds.map((h) => ({ slotKey: h.slotKey, userId: h.userId })),
    blockedSlots: initialSignals.blockedSlots,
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
  const serviceStartingPrices =
    locale === 'id'
      ? ['Mulai Rp 350.000/bln', 'Mulai Rp 90.000/jam', 'Termasuk di semua paket']
      : ['From Rp 350.000/mo', 'From Rp 90.000/h', 'Included in all plans'];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* 1. FULL-BLEED ARCHITECTURAL HERO (ADAPTIVE VIDEO / PHOTO) + ANCHORED WORKSPACE FINDER */}
      <section className="relative bg-neutral-0">
        {/* Sunlit Central Jakarta Boardroom Stage */}
        <div className="relative flex min-h-[460px] flex-col justify-center overflow-hidden bg-ink text-neutral-0 sm:min-h-[530px] lg:min-h-[580px]">
          <HeroMediaBackground
            imageSrc="/Homepage/Hero-section/Hero-section.jpg"
            videoSrc="/Homepage/Hero-section/Hero-section.mp4"
            imageAlt="Sunlit executive boardroom at MeetingLab Kebon Sirih overlooking Central Jakarta"
          />

          <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-28 pt-14 sm:px-6 sm:pb-36 sm:pt-20 lg:pb-40 lg:pt-24">
            <div className="max-w-3xl">
              <div className="flex items-center gap-3">
                <span className="h-[2px] w-7 shrink-0 rounded-full bg-signal-500" aria-hidden="true" />
                <span className="font-lab text-[11px] font-semibold uppercase tracking-[0.18em] text-signal-100 sm:text-xs">
                  {copy.hero.eyebrow}
                </span>
              </div>

              <h1 className="mt-4 text-display text-neutral-0 drop-shadow-[0_2px_20px_rgba(13,19,24,0.45)]">
                {copy.hero.headline}
              </h1>

              <p className="mt-4 max-w-2xl text-base leading-relaxed text-neutral-100/95 drop-shadow-[0_1px_12px_rgba(13,19,24,0.45)] sm:text-lg">
                {copy.hero.subheadline}
              </p>
            </div>
          </div>

          {/* Subtle real-space caption tucked at lower-right on desktop */}
          <div className="pointer-events-none absolute bottom-28 right-6 z-10 hidden items-center gap-1.5 rounded-full border border-neutral-0/20 bg-ink/45 px-3 py-1 backdrop-blur-md lg:inline-flex">
            <MapPin className="h-3.5 w-3.5 text-signal-500" />
            <span className="font-lab text-[11px] font-medium tracking-wide text-neutral-100">
              Boardroom B · Kebon Sirih, Jakarta Pusat
            </span>
          </div>
        </div>

        {/* Anchored Floating Workspace Search Bar bridging Hero Media -> White Surface */}
        <div className="relative z-20 mx-auto -mt-20 max-w-6xl px-4 pb-10 sm:-mt-24 sm:px-6 sm:pb-12">
          <HeroSearchBar
            locations={locations}
            rooms={rooms}
            plans={plans}
            todayWib={todayWib}
            locale={locale}
          />
        </div>
      </section>

      {/* 2. CLEAN LIGHT TRUST STATS STRIP (CLOUD-50) */}
      <section className="border-y border-neutral-200 bg-cloud-50 text-navy-900">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-8 sm:px-6 lg:grid-cols-4">
          {copy.stats.map((stat) => (
            <div
              key={stat.label}
              className="border-l border-neutral-300/80 pl-4 first:border-l-0 first:pl-0"
            >
              <p className="text-2xl font-extrabold text-navy-900 sm:text-3xl">
                <CountUpStat
                  target={stat.value}
                  suffix={stat.suffix}
                  decimals={Number.isInteger(stat.value) ? 0 : 1}
                />
              </p>
              <p className="mt-1 text-xs font-medium text-slate-500 sm:text-sm">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 2B. DEDICATED INTERACTIVE BLUEPRINT & FLOORPLAN SHOWCASE (WHITE) */}
      <section className="relative overflow-hidden border-b border-neutral-200 bg-neutral-0 py-14 sm:py-20">
        <BlueprintGrid variant="light" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-5">
              <Badge variant="steel" className="font-lab">
                {sec.floorplanEyebrow}
              </Badge>
              <h2 className="text-h2 text-navy-900">{sec.floorplanTitle}</h2>
              <p className="text-sm leading-relaxed text-slate-500">{sec.floorplanDesc}</p>

              <ul className="space-y-2.5 text-sm font-medium text-navy-900">
                {sec.floorplanBullets.map((bullet) => (
                  <li key={bullet} className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                    {bullet}
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button asChild size="lg" variant="primary">
                  <Link href="/book">
                    {copy.hero.primaryCta}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href="/pricing">{copy.hero.secondaryCta}</Link>
                </Button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <LiveFloorplanHero rooms={floorplanNodes} />
            </div>
          </div>
        </div>
      </section>

      {/* 3. THREE CORE SERVICES — BRIGHT MARKETPLACE CARDS (WHITE) */}
      <section className="bg-neutral-0 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <span className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
                {sec.solutionsEyebrow}
              </span>
              <h2 className="mt-2 text-h2 text-navy-900">{sec.solutionsTitle}</h2>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/virtual-office">
                {sec.solutionsCta}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {copy.services.map((service, idx) => {
              const Icon = serviceIcons[idx] ?? Building2;
              return (
                <div
                  key={service.code}
                  className="group flex flex-col justify-between rounded-[22px] border border-neutral-200 bg-neutral-0 p-6 transition-all hover:border-signal-500 hover:shadow-[var(--shadow-floating)] sm:p-7"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-signal-100 text-ink">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="rounded-full bg-cloud-50 px-2.5 py-1 font-lab text-[11px] font-bold text-steel-600 border border-neutral-200">
                        {serviceStartingPrices[idx]}
                      </span>
                    </div>
                    <h3 className="mt-5 text-h3 text-navy-900">{service.title}</h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-500">
                      {service.description}
                    </p>
                  </div>
                  <Link
                    href={service.href}
                    className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-steel-600 transition-colors group-hover:text-navy-900"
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

      {/* 4. HOW IT WORKS — 4 CLEAN LIGHT STEPS (CLOUD-50) */}
      <section className="border-y border-neutral-200 bg-cloud-50 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <span className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
                {sec.howEyebrow}
              </span>
              <h2 className="mt-2 text-h2 text-navy-900">{sec.howTitle}</h2>
            </div>
            <MailDropBadge
              count={3}
              label={locale === 'id' ? 'Sinyal Surat Masuk Live' : 'Live Mail Drop Signal'}
              dark={false}
            />
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {copy.howItWorks.map((item) => (
              <div
                key={item.step}
                className="relative rounded-[20px] border border-neutral-200 bg-neutral-0 p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-signal-100 font-lab text-sm font-extrabold text-ink">
                    {item.step}
                  </span>
                  <span className="rounded-full border border-neutral-200 bg-cloud-50 px-2.5 py-0.5 font-lab text-[10px] font-bold tracking-wider text-steel-600">
                    {item.code}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-navy-900">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. LIVE AVAILABILITY PREVIEW WIDGET (WHITE) */}
      <section className="bg-neutral-0 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <LiveAvailabilityWidget
            rooms={rooms}
            locations={locations}
            todayWib={todayWib}
            initialDateWib={previewDateWib}
            initialRoomId={defaultPreviewRoom.id}
            initialSlots={initialSlots}
          />
        </div>
      </section>

      {/* 6. THREE CENTRAL JAKARTA LOCATIONS — vOFFICE DIRECTORY STYLE (CLOUD-50) */}
      <section className="border-y border-neutral-200 bg-cloud-50 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
                {sec.locationsEyebrow}
              </span>
              <h2 className="mt-2 text-h2 text-navy-900">{sec.locationsTitle}</h2>
            </div>
            <Button variant="outline" asChild>
              <Link href="/locations">
                {sec.locationsCta}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <JakartaGoogleMap
                locations={locations}
                heightClass="min-h-[340px] sm:min-h-[380px] lg:min-h-[420px]"
              />
            </div>

            <div className="grid gap-4 lg:col-span-7">
              {locations.map((loc) => {
                const hubRooms = rooms.filter((r) => r.locationId === loc.id);
                const lowestRate = Math.min(...hubRooms.map((r) => r.hourlyRateIdr));
                return (
                  <div
                    key={loc.id}
                    className="flex flex-col justify-between gap-4 rounded-[20px] border border-neutral-200 bg-neutral-0 p-5 transition-colors hover:border-signal-500 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-bold text-navy-900">{loc.name}</h3>
                        <Badge variant="signal">
                          {hubRooms.length} {locale === 'id' ? 'ruangan' : 'rooms'}
                        </Badge>
                        <span className="font-lab text-xs font-semibold text-steel-600">
                          {locale === 'id' ? 'mulai' : 'from'} {formatIDR(lowestRate)}/
                          {locale === 'id' ? 'jam' : 'h'}
                        </span>
                      </div>
                      <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-steel-600" />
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
                      <Link href={`/rooms?location=${loc.id}`}>
                        {locale === 'id' ? 'Lihat ruang' : 'See rooms'}
                      </Link>
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 7. PRICING TEASER WITH ODOMETER ROLL (WHITE) */}
      <section className="bg-neutral-0 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
              {sec.pricingEyebrow}
            </span>
            <h2 className="mt-2 text-h2 text-navy-900">{sec.pricingTitle}</h2>
            <p className="mt-2.5 text-sm text-slate-500">{sec.pricingDesc}</p>
          </div>

          <div className="mt-8">
            <PricingSection plans={plans} compact locale={locale} />
          </div>
        </div>
      </section>

      {/* 8. ONE FOCUSED PORTAL SHOWCASE BAND (CLOUD-50 WRAPPER + COMPACT NAVY DEVICE FRAME) */}
      <section className="border-y border-neutral-200 bg-cloud-50 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-10 max-w-2xl">
            <span className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
              {sec.portalEyebrow}
            </span>
            <h2 className="mt-2 text-h2 text-navy-900">{sec.portalTitle}</h2>
            <p className="mt-2.5 text-sm text-slate-500">{sec.portalDesc}</p>
          </div>
          <PortalPreviewMock />
        </div>
      </section>

      {/* 9. TESTIMONIALS & FAQ (WHITE) */}
      <section className="bg-neutral-0 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <span className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
              {sec.testimonialsEyebrow}
            </span>
            <h2 className="mt-2 text-h2 text-navy-900">{sec.testimonialsTitle}</h2>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {copy.testimonials.map((item) => (
              <figure
                key={item.author}
                className="flex flex-col justify-between rounded-[20px] border border-neutral-200 bg-cloud-50 p-6"
              >
                <div>
                  <Quote className="h-6 w-6 text-steel-600" />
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
                {sec.faqEyebrow}
              </span>
              <h2 className="mt-2 text-h2 text-navy-900">{sec.faqTitle}</h2>
              <p className="mt-3 text-sm text-slate-500">{sec.faqDesc}</p>
              <Button variant="outline" asChild className="mt-5">
                <Link href="/contact">{sec.faqCta}</Link>
              </Button>
            </div>
            <div className="rounded-[22px] border border-neutral-200 bg-cloud-50 px-6 py-2 lg:col-span-8">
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

      {/* 10. CLEAN ACCENT CTA BAND (NAVY-900 — USED SPARINGLY AS CLOSING ANCHOR) */}
      <section className="relative overflow-hidden bg-navy-900 py-14 text-neutral-0 sm:py-16">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-signal-500/40 bg-signal-500/15 px-3.5 py-1 font-lab text-xs font-bold text-signal-500">
            {sec.finalEyebrow}
          </span>
          <h2 className="mt-4 text-h1 text-neutral-0">{sec.finalTitle}</h2>
          <p className="mx-auto mt-3 max-w-2xl text-base text-neutral-300">{sec.finalDesc}</p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Button asChild size="lg" variant="primary">
              <Link href="/book">
                {sec.finalPrimaryCta}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outlineDark">
              <Link href="/login">{sec.finalSecondaryCta}</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
