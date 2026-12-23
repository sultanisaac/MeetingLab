import type { Metadata } from 'next';
import { requireAdmin } from '@/server/auth/session';
import { getAppConfig } from '@/server/config';
import { getRepositories } from '@/server/repositories';
import { RoomEditorForm } from '@/components/admin/room-editor-form';

export const metadata: Metadata = {
  title: 'Admin · Add New Room',
};

export const dynamic = 'force-dynamic';

export default async function AdminNewRoomPage() {
  await requireAdmin();
  const repos = await getRepositories();
  const [locations, allRooms] = await Promise.all([
    repos.locations.listAll(),
    repos.rooms.listAll(),
  ]);

  const config = getAppConfig();

  return (
    <div className="mx-auto max-w-7xl">
      <RoomEditorForm
        room={null}
        locations={locations}
        totalRooms={allRooms.length}
        useVercelBlob={config.useVercelBlob}
      />
    </div>
  );
}

