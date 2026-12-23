'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  Archive,
  ArrowLeft,
  Building2,
  Camera,
  CheckCircle2,
  ExternalLink,
  FileText,
  Landmark,
  Mail,
  Package,
  ScanLine,
  Truck,
  X,
} from 'lucide-react';
import { MAIL_FORWARDING_FEE_IDR } from '@/domain/constants';
import { formatIDR, formatIsoToWib } from '@/domain/format';
import type { Location, MailCategory, MailItem } from '@/domain/schemas';
import {
  requestMailForwardAction,
  requestMailScanAction,
  updateMailStatusAction,
} from '@/server/actions/portal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FieldLabel, Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { MailDropBadge } from '@/components/motion/blueprint-signal';

const CATEGORY_META: Record<
  MailCategory,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  letter: { label: 'Letter', icon: Mail },
  package: { label: 'Package', icon: Package },
  government_tax: { label: 'Government / Tax', icon: Building2 },
  bank: { label: 'Bank', icon: Landmark },
  courier: { label: 'Courier', icon: Truck },
};

export function MailInboxClient({
  items,
  locations,
  initialSelectedId,
}: {
  items: MailItem[];
  locations: Location[];
  initialSelectedId?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [categoryFilter, setCategoryFilter] = React.useState<string>('all');
  const [statusFilter, setStatusFilter] = React.useState<string>('all');
  const [selectedId, setSelectedId] = React.useState<string | null>(
    initialSelectedId ?? items[0]?.id ?? null,
  );
  const [mobileDetailOpen, setMobileDetailOpen] = React.useState<boolean>(
    Boolean(initialSelectedId),
  );
  const [forwardAddress, setForwardAddress] = React.useState(
    'Jl. Kemang Raya No. 42, Jakarta Selatan',
  );
  const [showForwardForm, setShowForwardForm] = React.useState(false);
  const [showScanPreview, setShowScanPreview] = React.useState(false);
  const [busyAction, setBusyAction] = React.useState<string | null>(null);

  const locMap = React.useMemo(
    () => new Map(locations.map((l) => [l.id, l])),
    [locations],
  );

  const filtered = React.useMemo(() => {
    return items.filter((m) => {
      if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      return true;
    });
  }, [items, categoryFilter, statusFilter]);

  const selected =
    items.find((i) => i.id === selectedId) ?? filtered[0] ?? null;

  const arrivedCount = items.filter((i) => i.status === 'arrived').length;

  const handleRequestScan = async (mailId: string) => {
    setBusyAction('scan');
    try {
      const res = await requestMailScanAction(mailId);
      if (!res.ok) {
        toast({ title: 'Scan failed', description: res.error, variant: 'danger' });
        return;
      }
      setShowScanPreview(true);
      toast({
        title: '300 DPI PDF scan complete',
        description: res.message,
        variant: 'success',
      });
      router.refresh();
    } finally {
      setBusyAction(null);
    }
  };

  const handleRequestForward = async (mailId: string) => {
    setBusyAction('forward');
    try {
      const res = await requestMailForwardAction(mailId, forwardAddress);
      if (!res.ok) {
        toast({ title: 'Forwarding failed', description: res.error, variant: 'danger' });
        return;
      }
      setShowForwardForm(false);
      toast({
        title: 'GoSend forwarding scheduled',
        description: res.message,
        variant: 'success',
      });
      router.refresh();
    } finally {
      setBusyAction(null);
    }
  };

  const handleStatusUpdate = async (
    mailId: string,
    status: 'pickup_ready' | 'collected' | 'archived',
  ) => {
    setBusyAction(status);
    try {
      const res = await updateMailStatusAction(mailId, status);
      if (!res.ok) {
        toast({ title: 'Update failed', description: res.error, variant: 'danger' });
        return;
      }
      toast({ title: 'Mail status updated', description: res.message, variant: 'success' });
      router.refresh();
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
            DIGITAL MAILROOM
          </p>
          <h1 className="mt-1 text-h2 text-navy-900">Mail & Packages</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Request 300 DPI scans, dispatch GoSend forwarding, or schedule desk pickup in one click.
          </p>
        </div>
        <MailDropBadge count={arrivedCount} label="Fresh Arrivals" />
      </div>

      {/* Category & Status Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-neutral-200 bg-neutral-0 p-4">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: 'All types' },
            { id: 'letter', label: 'Letters' },
            { id: 'package', label: 'Packages' },
            { id: 'government_tax', label: 'Gov / Tax' },
            { id: 'bank', label: 'Bank' },
            { id: 'courier', label: 'Courier' },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                categoryFilter === cat.id
                  ? 'bg-navy-900 text-neutral-0'
                  : 'bg-cloud-50 text-slate-500 hover:bg-mist-100 hover:text-navy-900'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter mail by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-[8px] border border-neutral-300 bg-neutral-0 px-3 text-xs font-semibold text-navy-900"
        >
          <option value="all">All statuses</option>
          <option value="arrived">Arrived</option>
          <option value="scan_requested">Scan requested</option>
          <option value="scanned">Scanned</option>
          <option value="forwarded">Forwarded</option>
          <option value="pickup_ready">Ready for pickup</option>
          <option value="collected">Collected</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {/* Master-Detail Inbox Layout */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Mail className="h-5 w-5" />}
          title="No mail items match your filters"
          description="Clear filters or wait for new envelopes/packages logged by our Central Jakarta lobby desk."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setCategoryFilter('all');
                setStatusFilter('all');
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Mail List (hidden on mobile while inspecting a selected mail item) */}
          <div className={`space-y-2.5 lg:col-span-6 ${mobileDetailOpen ? 'hidden lg:block' : 'block'}`}>
            {filtered.map((item) => {
              const meta = CATEGORY_META[item.category];
              const Icon = meta.icon;
              const active = selected?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setMobileDetailOpen(true);
                    setShowForwardForm(false);
                    setShowScanPreview(false);
                  }}
                  data-testid={`mail-row-${item.id}`}
                  className={`flex w-full items-start justify-between gap-3 rounded-[18px] border p-4 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-signal-500 bg-signal-100/50 ring-1 ring-signal-500'
                      : 'border-neutral-200 bg-neutral-0 hover:border-navy-700'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {item.photoUrl ? (
                      <div className="mt-0.5 h-10 w-12 shrink-0 overflow-hidden rounded-[8px] border border-neutral-200 bg-navy-800">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.photoUrl}
                          alt={`Envelope from ${item.sender}`}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-navy-800 text-signal-500">
                        <Icon className="h-4 w-4" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-bold text-navy-900">{item.sender}</p>
                        {item.photoUrl ? (
                          <Camera className="h-3 w-3 shrink-0 text-steel-600" />
                        ) : null}
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{item.subject}</p>
                      <p className="mt-1 font-lab text-[11px] text-neutral-500">
                        {meta.label} · {formatIsoToWib(item.receivedAt)} WIB
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant={
                      item.status === 'arrived'
                        ? 'signal'
                        : item.status === 'scanned' || item.status === 'collected'
                          ? 'success'
                          : 'neutral'
                    }
                    className="shrink-0 capitalize"
                  >
                    {item.status.replace('_', ' ')}
                  </Badge>
                </button>
              );
            })}
          </div>

          {/* Detail Inspector Drawer/Card (full-width on mobile with Back button, sticky right pane on lg+) */}
          {selected ? (
            <div className={`lg:col-span-6 ${mobileDetailOpen ? 'block' : 'hidden lg:block'}`}>
              <button
                type="button"
                onClick={() => setMobileDetailOpen(false)}
                className="mb-3 inline-flex items-center gap-1.5 rounded-[10px] border border-neutral-200 bg-neutral-0 px-3 py-2 text-xs font-bold text-navy-900 hover:bg-mist-100 lg:hidden cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-steel-600" />
                Back to mail list
              </button>
              <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-5 shadow-[var(--shadow-floating)] sm:p-6 lg:sticky lg:top-22">
                {/* Real Envelope/Package Photo (when uploaded by reception) or Styled Capture Card */}
                {selected.photoUrl ? (
                  <div className="overflow-hidden rounded-[16px] border border-neutral-200 bg-navy-950">
                    <div className="relative aspect-[16/10] w-full">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={selected.photoUrl}
                        alt={`Reception envelope photo from ${selected.sender}`}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-navy-950/90 px-2.5 py-1 font-lab text-[10px] font-bold text-signal-500">
                        <Camera className="h-3 w-3" />
                        LOBBY PHOTO · {locMap.get(selected.locationId)?.shortName.toUpperCase()}
                      </div>
                      {selected.photoUrl.startsWith('http') ? (
                        <a
                          href={selected.photoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-neutral-0/95 px-2.5 py-1 text-[11px] font-bold text-navy-900 shadow-sm hover:bg-signal-500 hover:text-ink"
                        >
                          Open full photo
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null}
                    </div>
                    <div className="border-t border-line-400/40 bg-navy-900 px-4 py-3 text-neutral-0">
                      <p className="text-sm font-bold">{selected.sender}</p>
                      <p className="text-xs text-neutral-300">{selected.subject}</p>
                    </div>
                  </div>
                ) : (
                  <div className="relative overflow-hidden rounded-[16px] border border-line-400/50 bg-navy-800 p-5 text-neutral-0">
                    <div className="flex items-center justify-between font-lab text-[11px] text-signal-500">
                      <span>
                        ENVELOPE CAPTURE · {locMap.get(selected.locationId)?.shortName.toUpperCase()}
                      </span>
                      <span>{selected.trackingNumber ?? 'NO TRACKING ID'}</span>
                    </div>
                    <div className="mt-4 rounded-[12px] border border-dashed border-line-400 bg-navy-950/75 p-4">
                      <p className="font-lab text-[10px] uppercase text-neutral-400">FROM</p>
                      <p className="text-sm font-bold text-neutral-0">{selected.sender}</p>
                      <p className="mt-2 font-lab text-[10px] uppercase text-neutral-400">
                        ITEM / RE
                      </p>
                      <p className="text-xs text-neutral-200">{selected.subject}</p>
                    </div>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="signal" className="capitalize">
                    Status: {selected.status.replace('_', ' ')}
                  </Badge>
                  <span className="font-lab text-xs text-slate-500">
                    Logged {formatIsoToWib(selected.receivedAt)} WIB
                  </span>
                </div>

                {selected.scanSummary ? (
                  <div className="mt-4 rounded-[14px] border border-success/35 bg-success/10 p-4">
                    <div className="flex items-center justify-between">
                      <p className="inline-flex items-center gap-1.5 text-xs font-bold text-success">
                        <FileText className="h-4 w-4" />
                        Digital PDF Scan Available
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowScanPreview((s) => !s)}
                        className="text-xs font-bold text-navy-900 underline cursor-pointer"
                      >
                        {showScanPreview ? 'Hide preview' : 'Open PDF preview'}
                      </button>
                    </div>
                    <p className="mt-1.5 text-xs text-navy-900">{selected.scanSummary}</p>
                    {showScanPreview ? (
                      <div className="mt-3 rounded-[10px] border border-neutral-300 bg-neutral-0 p-4 font-lab text-[11px] leading-relaxed text-navy-900">
                        <div className="flex items-center justify-between border-b border-neutral-200 pb-2">
                          <span>MEETINGLAB OCR SCAN · PAGE 1/1</span>
                          <button
                            type="button"
                            onClick={() => setShowScanPreview(false)}
                            aria-label="Close scan preview"
                            className="cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="mt-2 font-bold">{selected.sender}</p>
                        <p className="mt-1">Subject: {selected.subject}</p>
                        <p className="mt-2 text-slate-500">
                          [Demo Scanned Document Preview — Verified intact at Central Jakarta lobby
                          reception. Original sealed envelope safely stored in Mail Vault.]
                        </p>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {selected.forwardAddress ? (
                  <div className="mt-3 rounded-[12px] bg-cloud-50 p-3 text-xs text-navy-900">
                    <strong>Forwarded via GoSend to:</strong> {selected.forwardAddress} (
                    <span className="font-lab">
                      {formatIDR(selected.forwardFeeIdr ?? MAIL_FORWARDING_FEE_IDR)}
                    </span>
                    )
                  </div>
                ) : null}

                {/* Action Buttons */}
                <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={busyAction !== null}
                    onClick={() => void handleRequestScan(selected.id)}
                    data-testid="mail-action-scan"
                  >
                    <ScanLine className="h-4 w-4" />
                    {busyAction === 'scan'
                      ? 'Scanning…'
                      : selected.scanSummary
                        ? 'Re-generate PDF scan'
                        : 'Request digital scan'}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyAction !== null}
                    onClick={() => setShowForwardForm((s) => !s)}
                    data-testid="mail-action-forward-toggle"
                  >
                    <Truck className="h-4 w-4 text-steel-600" />
                    Forward via GoSend ({formatIDR(MAIL_FORWARDING_FEE_IDR)})
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyAction !== null}
                    onClick={() => void handleStatusUpdate(selected.id, 'pickup_ready')}
                  >
                    <CheckCircle2 className="h-4 w-4 text-success" />
                    Mark for desk pickup
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busyAction !== null}
                    onClick={() => void handleStatusUpdate(selected.id, 'archived')}
                  >
                    <Archive className="h-4 w-4 text-slate-500" />
                    Archive item
                  </Button>
                </div>

                {showForwardForm ? (
                  <div className="mt-4 space-y-3 rounded-[14px] border border-signal-500/50 bg-signal-100/40 p-4">
                    <div>
                      <FieldLabel htmlFor="forward-addr">Jakarta Delivery Address</FieldLabel>
                      <Input
                        id="forward-addr"
                        value={forwardAddress}
                        onChange={(e) => setForwardAddress(e.target.value)}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500">
                      GoSend fee ({formatIDR(MAIL_FORWARDING_FEE_IDR)} + PPN 11%) will be added to
                      your Billing invoices automatically.
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      disabled={busyAction !== null}
                      onClick={() => void handleRequestForward(selected.id)}
                    >
                      {busyAction === 'forward' ? 'Scheduling…' : 'Confirm GoSend forwarding'}
                    </Button>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

