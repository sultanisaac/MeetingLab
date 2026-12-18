import type { Metadata } from 'next';
import { requireTenant } from '@/server/auth/session';
import { PortalSettingsClient } from '@/components/portal/settings-client';

export const metadata: Metadata = {
  title: 'Portal Settings',
};

export const dynamic = 'force-dynamic';

export default async function PortalSettingsPage() {
  const auth = await requireTenant('/portal/settings');

  return (
    <div className="mx-auto max-w-4xl">
      <PortalSettingsClient user={auth.user} company={auth.company} />
    </div>
  );
}

