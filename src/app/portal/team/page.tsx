import type { Metadata } from 'next';
import { requireTenant } from '@/server/auth/session';
import { getRepositories } from '@/server/repositories';
import { PortalTeamClient } from '@/components/portal/team-client';

export const metadata: Metadata = {
  title: 'Team Members',
};

export const dynamic = 'force-dynamic';

export default async function PortalTeamPage() {
  const [auth, repos] = await Promise.all([
    requireTenant('/portal/team'),
    getRepositories(),
  ]);

  const [members, plan] = await Promise.all([
    auth.company ? repos.users.listByCompany(auth.company.id) : Promise.resolve([auth.user]),
    auth.company?.planId ? repos.plans.findById(auth.company.planId) : Promise.resolve(null),
  ]);

  return (
    <div className="mx-auto max-w-6xl">
      <PortalTeamClient
        members={members}
        seatsIncluded={plan?.seatsIncluded ?? 1}
        currentUserId={auth.user.id}
      />
    </div>
  );
}

