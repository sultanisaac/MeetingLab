'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { formatIsoToWib } from '@/domain/format';
import type { Lead, LeadStatus, Location } from '@/domain/schemas';
import { updateLeadStatusAction } from '@/server/actions/admin';
import { Badge } from '@/components/ui/badge';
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

  return (
    <div className="overflow-hidden rounded-[22px] border border-neutral-200 bg-neutral-0">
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
  );
}

