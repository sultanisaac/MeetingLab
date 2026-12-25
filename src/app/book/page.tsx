import type { Metadata } from 'next';
import { MAX_BOOKING_DAYS_AHEAD } from '@/domain/constants';
import { addDaysToDateWib, getJakartaNowParts } from '@/domain/format';
import { calculateMonthlyQuotaSummary } from '@/domain/quota';
import { getCurrentAuth } from '@/server/auth/session';
import { getAppConfig } from '@/server/config';
import { getRepositories } from '@/server/repositories';
import { DemoBanner } from '@/components/layout/demo-banner';
import { MarketingHeader } from '@/components/layout/marketing-header';
import { MarketingFooter } from '@/components/layout/marketing-footer';
import { BookingWizard, type BookingTenantContext } from '@/components/booking/booking-wizard';

export const metadata: Metadata = {
  title: 'Book a Meeting Room (WIB)',
  description:
    'Reserve Central Jakarta meeting rooms in 1-hour WIB blocks with live availability, 10-minute checkout holds, quota credits, and Xendit checkout.',
};

export const dynamic = 'force-dynamic';

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{
    location?: string;
    room?: string;
    date?: string;
    start?: string;
    payment?: string;
  }>;
}) {
  const query = await searchParams;
  const [config, repos, auth] = await Promise.all([
    Promise.resolve(getAppConfig()),
    getRepositories(),
    getCurrentAuth(),
  ]);

  const [locations, rooms] = await Promise.all([
    repos.locations.listAll(),
    repos.rooms.listAll(),
  ]);

  const nowParts = getJakartaNowParts();
  // Default to tomorrow if past 18:30 WIB today so there are always plentiful open slots
  const defaultDate =
    nowParts.minuteOfDay >= 18 * 60 + 30
      ? addDaysToDateWib(nowParts.dateWib, 1)
      : nowParts.dateWib;

  const maxBookingDate = addDaysToDateWib(nowParts.dateWib, MAX_BOOKING_DAYS_AHEAD - 1);
  const initialDateWib =
    query.date &&
    /^\d{4}-\d{2}-\d{2}$/.test(query.date) &&
    query.date >= nowParts.dateWib &&
    query.date <= maxBookingDate
      ? query.date
      : defaultDate;

  const requestedRoom = query.room ? rooms.find((r) => r.id === query.room) : undefined;
  const initialLocationId =
    requestedRoom?.locationId ??
    (query.location && locations.some((l) => l.id === query.location)
      ? query.location
      : 'loc-kebon-sirih');
  const initialRoomId =
    requestedRoom?.id ??
    rooms.find((r) => r.locationId === initialLocationId && r.active)?.id ??
    rooms[0].id;

  let tenant: BookingTenantContext | null = null;
  if (auth) {
    let isMember = false;
    let planName: string | null = null;
    let remainingQuotaHours = 0;
    let includedQuotaHours = 0;

    if (auth.company?.planId && auth.company.status === 'active') {
      isMember = true;
      const [plan, companyBookings] = await Promise.all([
        repos.plans.findById(auth.company.planId),
        repos.bookings.listByCompany(auth.company.id),
      ]);
      if (plan) {
        planName = plan.name;
        includedQuotaHours = plan.includedMeetingHours;
        const summary = calculateMonthlyQuotaSummary({
          monthKey: nowParts.dateWib.slice(0, 7),
          includedHours: plan.includedMeetingHours,
          bookings: companyBookings,
        });
        remainingQuotaHours = summary.remainingQuotaHours;
      }
    }

    tenant = {
      userId: auth.user.id,
      name: auth.user.name,
      email: auth.user.email,
      companyName: auth.company?.name ?? null,
      planName,
      isMember,
      remainingQuotaHours,
      includedQuotaHours,
    };
  }

  return (
    <div className="flex min-h-screen flex-col">
      <DemoBanner enabled={config.demoMode} />
      <MarketingHeader
        userSummary={auth ? { name: auth.user.name, role: auth.user.role } : null}
      />
      <main className="flex-1 bg-cloud-50">
        <BookingWizard
          locations={locations}
          rooms={rooms}
          todayWib={nowParts.dateWib}
          initialLocationId={initialLocationId}
          initialRoomId={initialRoomId}
          initialDateWib={initialDateWib}
          initialStartSlot={query.start}
          tenant={tenant}
          paymentFailedBanner={query.payment === 'failed'}
        />
      </main>
      <MarketingFooter />
    </div>
  );
}

