import type { Metadata } from 'next';
import { getJakartaNowParts } from '@/domain/format';
import { requireTenant } from '@/server/auth/session';
import { getRepositories } from '@/server/repositories';
import { PortalBookingsClient } from '@/components/portal/bookings-client';

export const metadata: Metadata = {
  title: 'Portal Bookings',
};

export const dynamic = 'force-dynamic';

export default async function PortalBookingsPage() {
  const [auth, repos] = await Promise.all([
    requireTenant('/portal/bookings'),
    getRepositories(),
  ]);

  const todayWib = getJakartaNowParts().dateWib;
  const [bookings, rooms, locations] = await Promise.all([
    auth.company
      ? repos.bookings.listByCompany(auth.company.id)
      : repos.bookings.listByUser(auth.user.id),
    repos.rooms.listAll(),
    repos.locations.listAll(),
  ]);

  return (
    <div className="mx-auto max-w-6xl">
      <PortalBookingsClient
        bookings={bookings}
        rooms={rooms}
        locations={locations}
        todayWib={todayWib}
      />
    </div>
  );
}

