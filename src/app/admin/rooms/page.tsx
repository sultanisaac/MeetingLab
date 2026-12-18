import type { Metadata } from 'next';
import { getJakartaNowParts } from '@/domain/format';
import { requireAdmin } from '@/server/auth/session';
import { getAppConfig } from '@/server/config';
import { getRepositories } from '@/server/repositories';
import { RoomsManagerClient } from '@/components/admin/rooms-manager-client';

export const metadata: Metadata = {
  title: 'Admin · Rooms & Pricing',
};

export const dynamic = 'force-dynamic';

export default async function AdminRoomsPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  await requireAdmin();
  const [query, repos] = await Promise.all([searchParams, getRepositories()]);
  const config = getAppConfig();
  const [rooms, locations] = await Promise.all([
    repos.rooms.listAll(),
    repos.locations.listAll(),
  ]);

  return (
    <div className="mx-auto max-w-7xl">
      <RoomsManagerClient
        rooms={rooms}
        locations={locations}
        todayWib={getJakartaNowParts().dateWib}
        initialEditRoomId={query.edit}
        useVercelBlob={config.useVercelBlob}
      />
    </div>
  );
}

