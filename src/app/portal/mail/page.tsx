import type { Metadata } from 'next';
import { requireTenant } from '@/server/auth/session';
import { getRepositories } from '@/server/repositories';
import { MailInboxClient } from '@/components/portal/mail-inbox-client';

export const metadata: Metadata = {
  title: 'Mail & Packages',
};

export const dynamic = 'force-dynamic';

export default async function PortalMailPage({
  searchParams,
}: {
  searchParams: Promise<{ item?: string }>;
}) {
  const [query, auth, repos] = await Promise.all([
    searchParams,
    requireTenant('/portal/mail'),
    getRepositories(),
  ]);

  const [items, locations] = await Promise.all([
    auth.company ? repos.mail.listByCompany(auth.company.id) : Promise.resolve([]),
    repos.locations.listAll(),
  ]);

  return (
    <div className="mx-auto max-w-6xl">
      <MailInboxClient
        items={items}
        locations={locations}
        initialSelectedId={query.item}
      />
    </div>
  );
}

