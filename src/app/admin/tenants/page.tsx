import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { requireAdmin } from '@/server/auth/session';
import { getRepositories } from '@/server/repositories';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Admin · Tenants',
};

export const dynamic = 'force-dynamic';

export default async function AdminTenantsPage() {
  await requireAdmin();
  const repos = await getRepositories();
  const [companies, plans, locations, subs] = await Promise.all([
    repos.companies.listAll(),
    repos.plans.listAll(),
    repos.locations.listAll(),
    repos.subscriptions.listAll(),
  ]);

  const planMap = new Map(plans.map((p) => [p.id, p]));
  const locMap = new Map(locations.map((l) => [l.id, l]));
  const subMap = new Map(subs.map((s) => [s.companyId, s]));

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <p className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
          TENANT DIRECTORY · {companies.length} COMPANIES
        </p>
        <h1 className="mt-1 text-h2 text-navy-900">Registered Virtual Office Tenants</h1>
      </div>

      {/* Mobile Tenant Directory Cards */}
      <div className="space-y-3 md:hidden">
        {companies.map((c) => {
          const plan = c.planId ? planMap.get(c.planId) : null;
          const loc = locMap.get(c.addressLocationId);
          const sub = subMap.get(c.id);
          return (
            <div
              key={c.id}
              className="rounded-[20px] border border-neutral-200 bg-neutral-0 p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-navy-900">{c.name}</p>
                  <p className="mt-0.5 font-lab text-[11px] text-slate-500">
                    {c.domicileNumber} · {c.industry}
                  </p>
                </div>
                <Badge
                  variant={
                    c.status === 'active'
                      ? 'success'
                      : c.status === 'past_due'
                        ? 'danger'
                        : 'neutral'
                  }
                  className="shrink-0 capitalize"
                >
                  {c.status.replace('_', ' ')}
                </Badge>
              </div>
              <div className="grid grid-cols-3 gap-2 rounded-[12px] bg-cloud-50 px-3 py-2 text-xs">
                <div>
                  <p className="font-lab text-[10px] uppercase text-slate-500">Hub</p>
                  <p className="font-semibold text-navy-900">{loc?.shortName ?? '—'}</p>
                </div>
                <div>
                  <p className="font-lab text-[10px] uppercase text-slate-500">Plan</p>
                  <p className="font-semibold text-navy-900">{plan?.name ?? 'Guest'}</p>
                </div>
                <div>
                  <p className="font-lab text-[10px] uppercase text-slate-500">Cycle</p>
                  <p className="font-lab capitalize text-navy-900">{sub?.cycle ?? '—'}</p>
                </div>
              </div>
              <Button asChild size="sm" variant="outline" className="w-full">
                <Link href={`/admin/tenants/${c.id}`}>
                  Inspect tenant details
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          );
        })}
      </div>

      {/* Desktop Tenant Table */}
      <div className="hidden overflow-hidden rounded-[22px] border border-neutral-200 bg-neutral-0 md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 bg-cloud-50 font-lab text-xs uppercase text-slate-500">
                <th className="px-6 py-3.5">Company</th>
                <th className="px-4 py-3.5">Hub</th>
                <th className="px-4 py-3.5">Plan</th>
                <th className="px-4 py-3.5">Cycle</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {companies.map((c) => {
                const plan = c.planId ? planMap.get(c.planId) : null;
                const loc = locMap.get(c.addressLocationId);
                const sub = subMap.get(c.id);
                return (
                  <tr key={c.id} className="hover:bg-cloud-50/70">
                    <td className="px-6 py-3.5">
                      <p className="font-bold text-navy-900">{c.name}</p>
                      <p className="font-lab text-[11px] text-slate-500">
                        {c.domicileNumber} · {c.industry}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-navy-900">{loc?.shortName ?? '—'}</td>
                    <td className="px-4 py-3.5 font-semibold text-navy-900">
                      {plan?.name ?? 'Guest'}
                    </td>
                    <td className="px-4 py-3.5 font-lab text-xs capitalize text-slate-500">
                      {sub?.cycle ?? '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge
                        variant={
                          c.status === 'active'
                            ? 'success'
                            : c.status === 'past_due'
                              ? 'danger'
                              : 'neutral'
                        }
                        className="capitalize"
                      >
                        {c.status.replace('_', ' ')}
                      </Badge>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/admin/tenants/${c.id}`}>
                          Details
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

