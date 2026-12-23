'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Download } from 'lucide-react';
import { formatIsoToWib } from '@/domain/format';
import type { Lead, LeadStatus, Location } from '@/domain/schemas';
import { downloadCsvFile } from '@/lib/export-csv';
import { updateLeadStatusAction } from '@/server/actions/admin';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';

export function LeadsTableClient({
  leads,
  locations,
}: {
  leads: Lead[];
  locations: Location[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const locMap = React.useMemo(() => new Map(locations.map((l) => [l.id, l])), [locations]);

  const handleStatusChange = async (leadId: string, status: LeadStatus) => {
    setBusyId(leadId);
    try {
      const res = await updateLeadStatusAction(leadId, status);
      if (!res.ok) {
        toast({ title: 'Update failed', description: res.error, variant: 'danger' });
        return;
      }
      toast({ title: 'Lead updated', description: res.message, variant: 'success' });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = () => {
    const rows = leads.map((lead) => [
      formatIsoToWib(lead.createdAt),
      lead.companyName,
      lead.name,
      lead.email,
      lead.phone,
      lead.interest,
      lead.preferredLocationId
        ? (locMap.get(lead.preferredLocationId)?.shortName ?? lead.preferredLocationId)
        : 'Any Central Jakarta',
      lead.preferredTourDate ?? '',
      lead.status,
      lead.message ?? '',
    ]);
    downloadCsvFile(
      `meetinglab-leads-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Received (WIB)',
        'Company',
        'Contact Name',
        'Email',
        'Phone / WhatsApp',
        'Interest',
        'Preferred Hub',
        'Tour Date',
        'Stage',
        'Message',
      ],
      rows,
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button type="button" variant="outline" size="sm" onClick={handleExportCsv}>
          <Download className="h-3.5 w-3.5" />
          Export Leads CSV
        </Button>
      </div>
      {/* Mobile Lead Cards */}
      <div className="space-y-3 md:hidden">
        {leads.map((lead) => (
          <div
            key={lead.id}
            className="rounded-[20px] border border-neutral-200 bg-neutral-0 p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold text-navy-900">{lead.companyName}</p>
                <p className="text-xs text-slate-500">{lead.name}</p>
                <p className="mt-0.5 truncate font-lab text-[11px] text-steel-600">
                  {lead.email} · {lead.phone}
                </p>
              </div>
              <Badge variant="signal" className="shrink-0 capitalize">
                {lead.interest.replace('_', ' ')}
              </Badge>
            </div>

            {lead.message ? (
              <p className="rounded-[10px] bg-cloud-50 p-3 text-xs leading-relaxed text-slate-500">
                {lead.message}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 pt-3">
              <div className="text-[11px] text-slate-500">
                <p className="font-semibold text-navy-900">
                  {lead.preferredLocationId
                    ? locMap.get(lead.preferredLocationId)?.shortName
                    : 'Any Central Jakarta'}
                  {lead.preferredTourDate ? ` · Tour ${lead.preferredTourDate}` : ''}
                </p>
                <p className="font-lab">{formatIsoToWib(lead.createdAt)} WIB</p>
              </div>
              <select
                aria-label={`Update stage for ${lead.companyName}`}
                disabled={busyId === lead.id}
                value={lead.status}
                onChange={(e) =>
                  void handleStatusChange(lead.id, e.target.value as LeadStatus)
                }
                className="h-9 rounded-[8px] border border-neutral-300 bg-neutral-0 px-2.5 text-xs font-semibold capitalize text-navy-900"
              >
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="toured">Toured</option>
                <option value="converted">Converted</option>
              </select>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Leads Table */}
      <div className="hidden overflow-hidden rounded-[22px] border border-neutral-200 bg-neutral-0 md:block">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] text-left text-sm">
          <thead>
            <tr className="border-b border-neutral-200 bg-cloud-50 font-lab text-xs uppercase text-slate-500">
              <th className="px-6 py-3.5">Contact & Company</th>
              <th className="px-4 py-3.5">Interest & Hub</th>
              <th className="px-4 py-3.5">Message</th>
              <th className="px-4 py-3.5">Received</th>
              <th className="px-6 py-3.5 text-right">Stage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {leads.map((lead) => (
              <tr key={lead.id} className="hover:bg-cloud-50/70">
                <td className="px-6 py-4">
                  <p className="font-bold text-navy-900">{lead.companyName}</p>
                  <p className="text-xs text-slate-500">
                    {lead.name} · <span className="font-lab">{lead.email}</span>
                  </p>
                  <p className="font-lab text-[11px] text-steel-600">{lead.phone}</p>
                </td>
                <td className="px-4 py-4 text-xs">
                  <Badge variant="signal" className="capitalize">
                    {lead.interest.replace('_', ' ')}
                  </Badge>
                  <p className="mt-1 text-slate-500">
                    {lead.preferredLocationId
                      ? locMap.get(lead.preferredLocationId)?.shortName
                      : 'Any Central Jakarta'}
                  </p>
                  {lead.preferredTourDate ? (
                    <p className="font-lab text-[11px] text-navy-900">
                      Tour: {lead.preferredTourDate}
                    </p>
                  ) : null}
                </td>
                <td className="max-w-xs px-4 py-4 text-xs leading-relaxed text-slate-500">
                  {lead.message || '—'}
                </td>
                <td className="px-4 py-4 font-lab text-[11px] text-slate-500">
                  {formatIsoToWib(lead.createdAt)} WIB
                </td>
                <td className="px-6 py-4 text-right">
                  <select
                    aria-label={`Update stage for ${lead.companyName}`}
                    disabled={busyId === lead.id}
                    value={lead.status}
                    onChange={(e) =>
                      void handleStatusChange(lead.id, e.target.value as LeadStatus)
                    }
                    className="h-9 rounded-[8px] border border-neutral-300 bg-neutral-0 px-2.5 text-xs font-semibold capitalize text-navy-900"
                  >
                    <option value="new">New</option>
                    <option value="contacted">Contacted</option>
                    <option value="toured">Toured</option>
                    <option value="converted">Converted</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </div>
    </div>
  );
}

