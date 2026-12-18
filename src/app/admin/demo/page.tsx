import type { Metadata } from 'next';
import { requireAdmin } from '@/server/auth/session';
import { getRepositories } from '@/server/repositories';
import { DemoControlsClient } from '@/components/admin/demo-controls-client';

export const metadata: Metadata = {
  title: 'Admin · Demo Controls',
};

export const dynamic = 'force-dynamic';

export default async function AdminDemoPage() {
  await requireAdmin();
  const repos = await getRepositories();

  return (
    <div className="mx-auto max-w-5xl">
      <DemoControlsClient backend={repos.backend} />
    </div>
  );
}

