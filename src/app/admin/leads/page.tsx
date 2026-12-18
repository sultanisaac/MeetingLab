import type { Metadata } from 'next';
import { requireAdmin } from '@/server/auth/session';
import { getRepositories } from '@/server/repositories';
import { LeadsTableClient } from '@/components/admin/leads-table-client';

export const metadata: Metadata = {
  title: 'Admin · Leads & Tours',
};

export const dynamic = 'force-dynamic';

export default async function AdminLeadsPage() {
  await requireAdmin();
  const repos = await getRepositories();
  const [leads, locations] = await Promise.all([
    repos.leads.listAll(),
    repos.locations.listAll(),
  ]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <p className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
          SALES PIPELINE · {leads.length} INQUIRIES
        </p>
        <h1 className="mt-1 text-h2 text-navy-900">Contact & Tour Leads</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Every submission from the public `/contact` tour form lands here automatically.
        </p>
      </div>

      <LeadsTableClient leads={leads} locations={locations} />
    </div>
  );
}

