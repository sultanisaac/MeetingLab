'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Camera,
  CheckCircle2,
  Download,
  ExternalLink,
  Mail,
  ScanLine,
  Search,
  Truck,
} from 'lucide-react';
import { formatIsoToWib } from '@/domain/format';
import type { Company, Location, MailItem } from '@/domain/schemas';
import { downloadCsvFile } from '@/lib/export-csv';
import { adminUpdateMailStatusAction } from '@/server/actions/admin';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

type QueueTab = 'action' | 'completed' | 'all';

const ACTION_STATUSES = new Set([
  'arrived',
  'scan_requested',
  'forward_requested',
  'pickup_ready',
]);

export function MailQueueClient({
  items,
  companies,
  locations,
}: {
  items: MailItem[];
  companies: Company[];
  locations: Location[];
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [tab, setTab] = React.useState<QueueTab>('action');
  const [hubFilter, setHubFilter] = React.useState<string>('all');
  const [query, setQuery] = React.useState('');
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const compMap = React.useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies]);
  const locMap = React.useMemo(() => new Map(locations.map((l) => [l.id, l])), [locations]);

  const actionCount = items.filter((i) => ACTION_STATUSES.has(i.status)).length;
  const completedCount = items.length - actionCount;

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (tab === 'action' && !ACTION_STATUSES.has(item.status)) return false;
      if (tab === 'completed' && ACTION_STATUSES.has(item.status)) return false;
      if (hubFilter !== 'all' && item.locationId !== hubFilter) return false;
      if (q) {
        const compName = compMap.get(item.companyId)?.name.toLowerCase() ?? '';
        const haystack = `${compName} ${item.sender} ${item.subject} ${item.trackingNumber ?? ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [items, tab, hubFilter, query, compMap]);

  const handleFulfill = async (
    mailId: string,
    status: 'scanned' | 'forwarded' | 'collected',
  ) => {
    setBusyId(`${mailId}:${status}`);
    try {
      const res = await adminUpdateMailStatusAction({ mailId, status });
      if (!res.ok) {
        toast({ title: 'Could not update mail', description: res.error, variant: 'danger' });
        return;
      }
      toast({ title: 'Mailroom updated', description: res.message, variant: 'success' });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = () => {
    const rows = filtered.map((m) => [
      formatIsoToWib(m.receivedAt),
      compMap.get(m.companyId)?.name ?? m.companyId,
      locMap.get(m.locationId)?.shortName ?? m.locationId,
      m.category,
      m.sender,
      m.subject,
      m.trackingNumber ?? '',
      m.status,
      m.forwardAddress ?? '',
      m.photoUrl ? 'Yes' : 'No',
    ]);
    downloadCsvFile(
      `meetinglab-mailroom-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Received (WIB)',
        'Tenant Company',
        'Hub',
        'Category',
        'Sender',
        'Subject',
        'Tracking / Resi',
        'Status',
        'Forward Address',
        'Has Photo',
      ],
      rows,
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
            RECEPTION &amp; FULFILLMENT QUEUE
          </p>
          <h1 className="mt-1 text-h2 text-navy-900">Mailroom Queue</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Fulfill tenant scan, GoSend forwarding, and desk pickup requests across all Central
            Jakarta hubs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
          <Button variant="primary" size="sm" asChild>
            <Link href="/admin">Log new mail on Today Board</Link>
          </Button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col justify-between gap-3 rounded-[18px] border border-neutral-200 bg-neutral-0 p-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'action', label: `Action needed (${actionCount})` },
              { id: 'completed', label: `Completed (${completedCount})` },
              { id: 'all', label: `All items (${items.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                tab === t.id
                  ? 'bg-navy-900 text-neutral-0'
                  : 'bg-cloud-50 text-slate-500 hover:bg-mist-100 hover:text-navy-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-60 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tenant, sender, resi..."
              className="h-9 pl-8 text-xs"
            />
          </div>
          <select
            aria-label="Filter mailroom by hub"
            value={hubFilter}
            onChange={(e) => setHubFilter(e.target.value)}
            className="h-9 rounded-[8px] border border-neutral-300 bg-neutral-0 px-3 text-xs font-semibold text-navy-900"
          >
            <option value="all">All hubs</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.shortName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Queue List (Mobile Cards + Desktop Table) */}
      {filtered.length === 0 ? (
        <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-10 text-center">
          <Mail className="mx-auto h-7 w-7 text-steel-600" />
          <p className="mt-2 text-sm font-bold text-navy-900">No mail items in this view</p>
          <p className="mt-1 text-xs text-slate-500">
            All pending scan, forwarding, and pickup requests are caught up.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Fulfillment Cards */}
          <div className="space-y-3 lg:hidden">
            {filtered.slice(0, 60).map((item) => {
              const company = compMap.get(item.companyId);
              const hub = locMap.get(item.locationId);
              const isBusy = busyId?.startsWith(`${item.id}:`) ?? false;
              return (
                <div
                  key={item.id}
                  className="rounded-[20px] border border-neutral-200 bg-neutral-0 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {item.photoUrl ? (
                        <a
                          href={item.photoUrl.startsWith('http') ? item.photoUrl : undefined}
                          target="_blank"
                          rel="noreferrer"
                          className="h-12 w-14 shrink-0 overflow-hidden rounded-[8px] border border-neutral-200 bg-navy-900"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.photoUrl}
                            alt={`Envelope from ${item.sender}`}
                            className="h-full w-full object-cover"
                          />
                        </a>
                      ) : (
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-neutral-200 bg-cloud-50 text-steel-600">
                          <Mail className="h-4 w-4" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="font-bold text-navy-900">{item.sender}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{item.subject}</p>
                      </div>
                    </div>
                    <Badge
                      variant={
                        item.status === 'arrived' ||
                        item.status === 'scan_requested' ||
                        item.status === 'forward_requested'
                          ? 'signal'
                          : item.status === 'scanned' ||
                              item.status === 'forwarded' ||
                              item.status === 'collected'
                            ? 'success'
                            : 'neutral'
                      }
                      className="shrink-0 capitalize"
                    >
                      {item.status.replace('_', ' ')}
                    </Badge>
                  </div>

                  <div className="rounded-[12px] bg-cloud-50 px-3 py-2.5 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      {company ? (
                        <Link
                          href={`/admin/tenants/${company.id}`}
                          className="inline-flex items-center gap-1 font-bold text-navy-900 hover:text-steel-600"
                        >
                          {company.name}
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      ) : (
                        <span className="font-semibold text-navy-900">{item.companyId}</span>
                      )}
                      <span className="font-lab text-[11px] text-slate-500">
                        {hub?.shortName ?? 'Jakarta'} · {formatIsoToWib(item.receivedAt)} WIB
                      </span>
                    </div>
                    {item.trackingNumber ? (
                      <p className="font-lab text-[11px] text-steel-600">
                        Resi: {item.trackingNumber}
                      </p>
                    ) : null}
                    {item.forwardAddress ? (
                      <p className="text-[11px] font-medium text-navy-900">
                        GoSend → {item.forwardAddress}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {item.status !== 'scanned' ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        disabled={isBusy}
                        onClick={() => void handleFulfill(item.id, 'scanned')}
                      >
                        <ScanLine className="h-3.5 w-3.5" />
                        Mark scanned
                      </Button>
                    ) : null}
                    {item.status !== 'forwarded' ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        disabled={isBusy}
                        onClick={() => void handleFulfill(item.id, 'forwarded')}
                      >
                        <Truck className="h-3.5 w-3.5" />
                        Dispatch
                      </Button>
                    ) : null}
                    {item.status !== 'collected' ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={isBusy}
                        onClick={() => void handleFulfill(item.id, 'collected')}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                        Collected
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Queue Table */}
          <div className="hidden overflow-hidden rounded-[22px] border border-neutral-200 bg-neutral-0 lg:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-sm">
              <thead>
                <tr className="border-b border-neutral-200 bg-cloud-50 font-lab text-xs uppercase text-slate-500">
                  <th className="px-6 py-3.5">Item &amp; Photo</th>
                  <th className="px-4 py-3.5">Tenant Company</th>
                  <th className="px-4 py-3.5">Hub &amp; Received</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Concierge Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {filtered.slice(0, 60).map((item) => {
                  const company = compMap.get(item.companyId);
                  const hub = locMap.get(item.locationId);
                  const isBusy = busyId?.startsWith(`${item.id}:`) ?? false;
                  return (
                    <tr key={item.id} className="hover:bg-cloud-50/70">
                      <td className="px-6 py-3.5">
                        <div className="flex items-start gap-3">
                          {item.photoUrl ? (
                            <a
                              href={item.photoUrl.startsWith('http') ? item.photoUrl : undefined}
                              target="_blank"
                              rel="noreferrer"
                              className="relative h-11 w-14 shrink-0 overflow-hidden rounded-[8px] border border-neutral-200 bg-navy-900"
                              title="View uploaded envelope photo"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={item.photoUrl}
                                alt={`Envelope from ${item.sender}`}
                                className="h-full w-full object-cover"
                              />
                            </a>
                          ) : (
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-cloud-50 text-steel-600 border border-neutral-200">
                              <Mail className="h-4 w-4" />
                            </span>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="font-bold text-navy-900">{item.sender}</p>
                              {item.photoUrl ? (
                                <Camera className="h-3.5 w-3.5 text-steel-600" />
                              ) : null}
                            </div>
                            <p className="line-clamp-1 text-xs text-slate-500">{item.subject}</p>
                            {item.trackingNumber ? (
                              <p className="mt-0.5 font-lab text-[10px] text-steel-600">
                                Resi: {item.trackingNumber}
                              </p>
                            ) : null}
                            {item.forwardAddress ? (
                              <p className="mt-0.5 text-[11px] font-medium text-navy-900">
                                GoSend → {item.forwardAddress}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-xs">
                        {company ? (
                          <Link
                            href={`/admin/tenants/${company.id}`}
                            className="inline-flex items-center gap-1 font-bold text-navy-900 hover:text-steel-600"
                          >
                            {company.name}
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        ) : (
                          <span className="text-slate-500">{item.companyId}</span>
                        )}
                        <p className="mt-0.5 capitalize text-[11px] text-slate-500">
                          {item.category.replace('_', ' ')}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 text-xs">
                        <p className="font-semibold text-navy-900">{hub?.shortName ?? 'Jakarta'}</p>
                        <p className="font-lab text-[11px] text-slate-500">
                          {formatIsoToWib(item.receivedAt)} WIB
                        </p>
                      </td>

                      <td className="px-4 py-3.5">
                        <Badge
                          variant={
                            item.status === 'arrived' ||
                            item.status === 'scan_requested' ||
                            item.status === 'forward_requested'
                              ? 'signal'
                              : item.status === 'scanned' ||
                                  item.status === 'forwarded' ||
                                  item.status === 'collected'
                                ? 'success'
                                : 'neutral'
                          }
                          className="capitalize"
                        >
                          {item.status.replace('_', ' ')}
                        </Badge>
                      </td>

                      <td className="px-6 py-3.5 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {item.status !== 'scanned' ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => void handleFulfill(item.id, 'scanned')}
                              data-testid={`admin-mail-scan-${item.id}`}
                            >
                              <ScanLine className="h-3.5 w-3.5" />
                              Mark scanned
                            </Button>
                          ) : null}
                          {item.status !== 'forwarded' ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => void handleFulfill(item.id, 'forwarded')}
                            >
                              <Truck className="h-3.5 w-3.5" />
                              Dispatch
                            </Button>
                          ) : null}
                          {item.status !== 'collected' ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={isBusy}
                              onClick={() => void handleFulfill(item.id, 'collected')}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                              Collected
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </div>
        </>
      )}
    </div>
  );
}

