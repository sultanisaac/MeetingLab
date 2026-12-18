import type { Metadata } from 'next';
import Link from 'next/link';
import { FileCheck2, FileSignature, Receipt, ArrowUpRight, ShieldCheck } from 'lucide-react';
import { formatIDR, formatIsoToWib } from '@/domain/format';
import { requireTenant } from '@/server/auth/session';
import { getRepositories } from '@/server/repositories';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Documents & Domicile',
};

export const dynamic = 'force-dynamic';

export default async function PortalDocumentsPage() {
  const [auth, repos] = await Promise.all([
    requireTenant('/portal/documents'),
    getRepositories(),
  ]);

  const company = auth.company;
  const [location, plan, invoices] = await Promise.all([
    company?.addressLocationId
      ? repos.locations.findById(company.addressLocationId)
      : Promise.resolve(null),
    company?.planId ? repos.plans.findById(company.planId) : Promise.resolve(null),
    company ? repos.billing.listInvoicesByCompany(company.id) : Promise.resolve([]),
  ]);

  const paidInvoices = invoices.filter((i) => i.status === 'paid');

  const coreDocs = [
    {
      id: 'domicile-letter',
      title: 'Building Domicile Confirmation Letter',
      subtitle: `Ref ${company?.domicileNumber ?? 'ML-DOM-DEMO'} · ${location?.buildingName ?? 'Central Jakarta'}`,
      description:
        'Official commercial building domicile letter for OSS RBA, corporate bank accounts, and legal filings.',
      badge: plan?.domicileSupport ? 'Active & Verified' : 'Business+ Feature (Demo Preview)',
      icon: FileCheck2,
    },
    {
      id: 'service-agreement',
      title: 'Virtual Office & Room Service Agreement',
      subtitle: `${company?.name ?? auth.user.name} · ${plan?.name ?? 'Standard'} Terms`,
      description:
        'Countersigned MeetingLab workspace membership agreement detailing mailroom SLA, privacy, and room access.',
      badge: 'Executed Electronically',
      icon: FileSignature,
    },
    {
      id: 'pkp-compliance-pack',
      title: 'Tax & PKP Building Compliance Pack',
      subtitle: 'Commercial Zoning Confirmation + Floor Blueprint Extract',
      description:
        'Supporting commercial-zone attestation and inspection room booking letter for KPP verification.',
      badge: plan?.pkpReadyDocs ? 'PKP Ready' : 'Preview',
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <p className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
          LEGAL & COMPLIANCE VAULT
        </p>
        <h1 className="mt-1 text-h2 text-navy-900">Documents</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Open any document below to inspect or print/download as PDF.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        {coreDocs.map((doc) => {
          const Icon = doc.icon;
          return (
            <div
              key={doc.id}
              className="flex flex-col justify-between rounded-[20px] border border-neutral-200 bg-neutral-0 p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-navy-800 text-signal-500">
                    <Icon className="h-5 w-5" />
                  </span>
                  <Badge variant="signal">{doc.badge}</Badge>
                </div>
                <h2 className="mt-4 text-base font-bold text-navy-900">{doc.title}</h2>
                <p className="mt-1 font-lab text-xs text-steel-600">{doc.subtitle}</p>
                <p className="mt-2 text-xs leading-relaxed text-slate-500">{doc.description}</p>
              </div>

              <Button asChild size="sm" variant="outline" className="mt-5 w-full">
                <Link href={`/portal/documents/${doc.id}`}>
                  Open & Download PDF
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          );
        })}
      </div>

      {/* Paid Receipts */}
      <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-6">
        <div className="flex items-center gap-2 border-b border-neutral-200 pb-4">
          <Receipt className="h-4 w-4 text-steel-600" />
          <h2 className="text-base font-bold text-navy-900">Official Payment Receipts</h2>
        </div>

        <div className="mt-4 divide-y divide-neutral-200">
          {paidInvoices.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">No paid receipts yet.</p>
          ) : (
            paidInvoices.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div>
                  <p className="font-lab text-xs font-bold text-navy-900">{inv.invoiceNumber}</p>
                  <p className="text-xs text-slate-500">
                    {inv.lineItems[0]?.description} · Paid {inv.paidAt ? formatIsoToWib(inv.paidAt, false) : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-lab text-xs font-bold text-navy-900">
                    {formatIDR(inv.totalIdr)}
                  </span>
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/portal/billing/invoices/${inv.id}`}>View receipt</Link>
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

