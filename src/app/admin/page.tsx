import type { Metadata } from 'next';
import { getJakartaNowParts } from '@/domain/format';
import { requireAdmin } from '@/server/auth/session';
import { getAppConfig } from '@/server/config';
import { getRepositories } from '@/server/repositories';
import { TodayBoardClient } from '@/components/admin/today-board-client';

export const metadata: Metadata = {
  title: 'Admin Today Board',
};

export const dynamic = 'force-dynamic';

export default async function AdminHomePage() {
  await requireAdmin();
  const repos = await getRepositories();
  const config = getAppConfig();
  const todayWib = getJakartaNowParts().dateWib;

  const [locations, rooms, todayBookings, companies] = await Promise.all([
    repos.locations.listAll(),
    repos.rooms.listAll(),
    repos.bookings.listByDate(todayWib),
    repos.companies.listAll(),
  ]);

  // Put PT Nusantara Kreatif Digital first in the mail logger dropdown for instant demo usability
  const sortedCompanies = [...companies].sort((a, b) => {
    if (a.id === 'comp-nusantara') return -1;
    if (b.id === 'comp-nusantara') return 1;
    return a.name.localeCompare(b.name);
  });

  return (
    <div className="mx-auto max-w-7xl">
      <TodayBoardClient
        todayWib={todayWib}
        locations={locations}
        rooms={rooms}
        todayBookings={todayBookings}
        companies={sortedCompanies}
        useVercelBlob={config.useVercelBlob}
      />
    </div>
  );
}

