import * as React from 'react';
import { DemoBanner } from '@/components/layout/demo-banner';
import { AdminShell } from '@/components/layout/admin-shell';
import { requireAdmin } from '@/server/auth/session';
import { getAppConfig } from '@/server/config';
import { getRepositories } from '@/server/repositories';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [config, auth, repos] = await Promise.all([
    Promise.resolve(getAppConfig()),
    requireAdmin(),
    getRepositories(),
  ]);

  const leads = await repos.leads.listAll();
  const newLeadsCount = leads.filter((l) => l.status === 'new').length;

  return (
    <div className="min-h-screen">
      <DemoBanner enabled={config.demoMode} />
      <AdminShell
        adminName={auth.user.name}
        adminEmail={auth.user.email}
        newLeadsCount={newLeadsCount}
      >
        {children}
      </AdminShell>
    </div>
  );
}

