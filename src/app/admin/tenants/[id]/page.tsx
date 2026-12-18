import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { formatIDR, formatIsoToWib, formatTimeRangeWib } from '@/domain/format';
import { requireAdmin } from '@/server/auth/session';
import { getRepositories } from '@/server/repositories';
import { Badge } from '@/components/ui/badge';

export const metadata: Metadata = {
  title: 'Admin · Tenant Detail',
};

export const dynamic = 'force-dynamic';

export default async function AdminTenantDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const repos = await getRepositories();
  const company = await repos.companies.findById(id);
  if (!company) notFound();

  const [plan, sub, location, users, bookings, mail, invoices, rooms] = await Promise.all([
    company.planId ? repos.plans.findById(company.planId) : Promise.resolve(null),
    repos.subscriptions.findByCompanyId(company.id),
    repos.locations.findById(company.addressLocationId),
    repos.users.listByCompany(company.id),
    repos.bookings.listByCompany(company.id),
    repos.mail.listByCompany(company.id),
    repos.billing.listInvoicesByCompany(company.id),
    repos.rooms.listAll(),
  ]);

  const roomMap = new Map(rooms.map((r) => [r.id, r]));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link
        href="/admin/tenants"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-steel-600 hover:text-navy-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Tenants
      </Link>

      <div className="rounded-[22px] border border-line-400/50 bg-navy-800 p-6 text-neutral-0">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-lab text-xs text-signal-500">{company.domicileNumber}</p>
            <h1 className="mt-1 text-h2">{company.name}</h1>
            <p className="mt-1 text-xs text-neutral-300">
              {company.industry} · NPWP: {company.npwp || '—'} · {location?.name}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="signalDark">{plan?.name ?? 'Guest'}</Badge>
            <Badge
              variant={company.status === 'active' ? 'success' : 'danger'}
              className="capitalize"
            >
              {sub?.status ?? company.status}
            </Badge>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-6 border-t border-line-400/40 pt-4 text-xs text-neutral-300">
          <span>Users: {users.map((u) => u.email).join(', ') || 'None'}</span>
          <span>Next renewal: {sub?.nextBillingDate ?? '—'}</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent Invoices */}
        <div className="rounded-[20px] border border-neutral-200 bg-neutral-0 p-5">
          <h2 className="text-sm font-bold text-navy-900">Invoices ({invoices.length})</h2>
          <div className="mt-3 space-y-2.5">
            {invoices.slice(0, 6).map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between rounded-[12px] bg-cloud-50 p-3 text-xs"
              >
                <div>
                  <p className="font-lab font-bold text-navy-900">{inv.invoiceNumber}</p>
                  <p className="text-slate-500">{inv.dueDate}</p>
                </div>
                <div className="text-right">
                  <p className="font-lab font-bold text-navy-900">{formatIDR(inv.totalIdr)}</p>
                  <Badge
                    variant={inv.status === 'paid' ? 'success' : 'danger'}
                    className="mt-0.5 capitalize"
                  >
                    {inv.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bookings */}
        <div className="rounded-[20px] border border-neutral-200 bg-neutral-0 p-5">
          <h2 className="text-sm font-bold text-navy-900">Bookings ({bookings.length})</h2>
          <div className="mt-3 space-y-2.5">
            {bookings.slice(0, 6).map((b) => (
              <div key={b.id} className="rounded-[12px] bg-cloud-50 p-3 text-xs">
                <p className="font-bold text-navy-900">{b.title}</p>
                <p className="text-slate-500">{roomMap.get(b.roomId)?.name ?? b.roomId}</p>
                <p className="mt-0.5 font-lab text-[11px] text-steel-600">
                  {b.dateWib} · {formatTimeRangeWib(b.startMinute, b.endMinute)}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Mail Items */}
        <div className="rounded-[20px] border border-neutral-200 bg-neutral-0 p-5">
          <h2 className="text-sm font-bold text-navy-900">Mailroom ({mail.length})</h2>
          <div className="mt-3 space-y-2.5">
            {mail.slice(0, 6).map((m) => (
              <div key={m.id} className="rounded-[12px] bg-cloud-50 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-bold text-navy-900">{m.sender}</p>
                  <Badge variant="neutral" className="capitalize">
                    {m.status.replace('_', ' ')}
                  </Badge>
                </div>
                <p className="mt-0.5 truncate text-slate-500">{m.subject}</p>
                <p className="mt-0.5 font-lab text-[10px] text-neutral-500">
                  {formatIsoToWib(m.receivedAt)} WIB
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

