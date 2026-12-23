import * as React from 'react';
import { DemoBanner } from '@/components/layout/demo-banner';
import { PortalShell } from '@/components/layout/portal-shell';
import { requireTenant } from '@/server/auth/session';
import { getAppConfig } from '@/server/config';
import { getRepositories } from '@/server/repositories';

export const dynamic = 'force-dynamic';

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [config, auth, repos] = await Promise.all([
    Promise.resolve(getAppConfig()),
    requireTenant('/portal'),
    getRepositories(),
  ]);

  const company = auth.company;
  const [plan, location, notifications, mailItems] = await Promise.all([
    company?.planId ? repos.plans.findById(company.planId) : Promise.resolve(null),
    company?.addressLocationId
      ? repos.locations.findById(company.addressLocationId)
      : Promise.resolve(null),
    repos.notifications.listByUser(auth.user.id),
    company ? repos.mail.listByCompany(company.id) : Promise.resolve([]),
  ]);

  const unreadMailCount = mailItems.filter(
    (m) => m.status === 'arrived' || m.status === 'scan_requested',
  ).length;

  return (
    <div className="min-h-screen">
      <DemoBanner enabled={config.demoMode} currentRole={auth.user.role} />
      <PortalShell
        user={{ name: auth.user.name, email: auth.user.email, role: auth.user.role }}
        companyName={company?.name ?? `${auth.user.name} (Guest)`}
        planName={plan?.name ?? 'Guest (Pay-as-you-go)'}
        locationName={location?.name ?? 'Central Jakarta'}
        notifications={notifications}
        unreadMailCount={unreadMailCount}
      >
        {children}
      </PortalShell>
    </div>
  );
}

