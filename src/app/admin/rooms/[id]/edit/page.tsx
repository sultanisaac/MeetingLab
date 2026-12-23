import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/server/auth/session';
import { getAppConfig } from '@/server/config';
import { getRepositories } from '@/server/repositories';
import { RoomEditorForm } from '@/components/admin/room-editor-form';

export const metadata: Metadata = {
  title: 'Admin · Edit Room',
};

export const dynamic = 'force-dynamic';

export default async function AdminEditRoomPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const [{ id }, repos] = await Promise.all([params, getRepositories()]);
  const [room, locations, allRooms] = await Promise.all([
    repos.rooms.findById(id),
    repos.locations.listAll(),
    repos.rooms.listAll(),
  ]);

  if (!room) notFound();

  const config = getAppConfig();

  return (
    <div className="mx-auto max-w-7xl">
      <RoomEditorForm
        room={room}
        locations={locations}
        totalRooms={allRooms.length}
        useVercelBlob={config.useVercelBlob}
      />
    </div>
  );
}

