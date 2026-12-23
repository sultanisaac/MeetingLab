import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { formatIDR, formatIsoToWib } from '@/domain/format';
import { requireTenant } from '@/server/auth/session';
import { getRepositories } from '@/server/repositories';
import { BrandLogo } from '@/components/layout/brand-logo';
import { Badge } from '@/components/ui/badge';
import { PrintButton } from '@/components/portal/print-button';

export const metadata: Metadata = {
  title: 'Printable Invoice',
};

export const dynamic = 'force-dynamic';

export default async function PrintableInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, _auth, repos] = await Promise.all([
    params,
    requireTenant('/portal/billing'),
    getRepositories(),
  ]);

  const invoice = await repos.billing.findInvoiceById(id);
  if (!invoice) notFound();

  const company = invoice.companyId
    ? await repos.companies.findById(invoice.companyId)
    : null;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="no-print flex items-center justify-between">
        <Link
          href="/portal/billing"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-steel-600 hover:text-navy-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Billing
        </Link>
        <PrintButton label="Download / Print PDF" />
      </div>

      <article className="print-sheet rounded-[22px] border border-neutral-200 bg-neutral-0 p-7 sm:p-10">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 pb-6">
          <div>
            <BrandLogo dark={false} />
            <p className="mt-2 text-xs text-slate-500">
              PT MeetingLab Ruang Jakarta (DEMO)
              <br />
              Gedung Meridian Axis, Jl. Kebon Sirih Barat No. 112, Jakarta Pusat 10340
              <br />
              NPWP: 09.900.112.4-021.000
            </p>
          </div>
          <div className="text-right">
            <Badge
              variant={invoice.status === 'paid' ? 'success' : 'signal'}
              className="uppercase"
            >
              {invoice.status}
            </Badge>
            <h1 className="mt-2 font-lab text-xl font-extrabold text-navy-900">
              {invoice.invoiceNumber}
            </h1>
            <p className="mt-1 font-lab text-xs text-slate-500">
              Issued: {formatIsoToWib(invoice.createdAt, false)}
              <br />
              Due: {invoice.dueDate}
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 text-xs">
          <div>
            <p className="font-lab uppercase text-slate-500">Billed To</p>
            <p className="mt-1 text-sm font-bold text-navy-900">{invoice.billedToName}</p>
            <p className="text-slate-500">{invoice.billedToEmail}</p>
            {company?.npwp ? (
              <p className="mt-0.5 font-lab text-slate-500">NPWP: {company.npwp}</p>
            ) : null}
          </div>
          <div className="sm:text-right">
            <p className="font-lab uppercase text-slate-500">Settlement Details</p>
            <p className="mt-1 font-semibold text-navy-900">
              {invoice.paymentChannel ?? 'Pending payment (Xendit)'}
            </p>
            {invoice.paidAt ? (
              <p className="font-lab text-success">
                Paid on {formatIsoToWib(invoice.paidAt)} WIB
              </p>
            ) : null}
          </div>
        </div>

        {/* Mobile Line Items */}
        <div className="mt-6 space-y-2.5 sm:hidden print:hidden">
          {invoice.lineItems.map((line, i) => (
            <div
              key={i}
              className="rounded-[12px] border border-neutral-200 bg-cloud-50 p-3.5 text-xs"
            >
              <p className="font-semibold text-navy-900">{line.description}</p>
              <div className="mt-2 flex items-center justify-between font-lab text-slate-500">
                <span>
                  {line.quantity} × {formatIDR(line.unitPriceIdr)}
                </span>
                <span className="font-bold text-navy-900">{formatIDR(line.amountIdr)}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop & Print Line Items Table */}
        <table className="mt-8 hidden w-full border-collapse text-left text-sm sm:table print:table">
          <thead>
            <tr className="border-y border-neutral-200 bg-cloud-50 font-lab text-xs uppercase text-slate-500">
              <th className="py-3 pl-3">Line Item</th>
              <th className="py-3 text-right">Qty</th>
              <th className="py-3 text-right">Unit Price</th>
              <th className="py-3 pr-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {invoice.lineItems.map((line, i) => (
              <tr key={i}>
                <td className="py-3.5 pl-3 text-navy-900">{line.description}</td>
                <td className="py-3.5 text-right font-lab text-xs">{line.quantity}</td>
                <td className="py-3.5 text-right font-lab text-xs">
                  {formatIDR(line.unitPriceIdr)}
                </td>
                <td className="py-3.5 pr-3 text-right font-lab font-semibold text-navy-900">
                  {formatIDR(line.amountIdr)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-6 flex justify-end">
          <div className="w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between text-slate-500">
              <span>Subtotal</span>
              <span className="font-lab font-semibold text-navy-900">
                {formatIDR(invoice.subtotalIdr)}
              </span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>PPN 11%</span>
              <span className="font-lab font-semibold text-navy-900">
                {formatIDR(invoice.taxIdr)}
              </span>
            </div>
            <div className="flex justify-between border-t border-neutral-200 pt-2.5 text-base font-extrabold text-navy-900">
              <span>Total</span>
              <span className="font-lab">{formatIDR(invoice.totalIdr)}</span>
            </div>
          </div>
        </div>

        <p className="mt-10 border-t border-neutral-200 pt-4 text-center font-lab text-[11px] text-neutral-500">
          Generated electronically by MeetingLab Demo · Use your browser&apos;s Print → Save as PDF
          for archival copies.
        </p>
      </article>
    </div>
  );
}

