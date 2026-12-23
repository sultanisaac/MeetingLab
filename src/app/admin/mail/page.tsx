import type { Metadata } from 'next';
import { requireAdmin } from '@/server/auth/session';
import { getRepositories } from '@/server/repositories';
import { MailQueueClient } from '@/components/admin/mail-queue-client';

export const metadata: Metadata = {
  title: 'Admin · Mailroom Queue',
};

export const dynamic = 'force-dynamic';

export default async function AdminMailQueuePage() {
  await requireAdmin();
  const repos = await getRepositories();
  const [items, companies, locations] = await Promise.all([
    repos.mail.listAll(),
    repos.companies.listAll(),
    repos.locations.listAll(),
  ]);

  return (
    <div className="mx-auto max-w-7xl">
      <MailQueueClient items={items} companies={companies} locations={locations} />
    </div>
  );
}

