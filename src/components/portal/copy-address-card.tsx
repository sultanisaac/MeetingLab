'use client';

import * as React from 'react';
import Link from 'next/link';
import { Building2, Check, Copy, FileText, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';

export function CopyAddressCard({
  companyName,
  domicileNumber,
  buildingName,
  streetAddress,
  district,
  city,
  postalCode,
}: {
  companyName: string;
  domicileNumber: string;
  buildingName: string;
  streetAddress: string;
  district: string;
  city: string;
  postalCode: string;
}) {
  const { toast } = useToast();
  const [copiedMode, setCopiedMode] = React.useState<'full' | 'oss' | null>(null);

  const formattedAddress = `${companyName}\n${buildingName}, ${streetAddress}\n${district}, ${city} ${postalCode}, DKI Jakarta, Indonesia`;
  const singleLineOss = `${buildingName}, ${streetAddress}, Kel. ${district}, ${city}, DKI Jakarta ${postalCode}`;

  const handleCopy = async (mode: 'full' | 'oss') => {
    const text = mode === 'full' ? formattedAddress : singleLineOss;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      toast({
        title: mode === 'full' ? 'Business address copied' : 'OSS / NIB single-line address copied',
        description: 'Ready to paste into invoices, tax filings, or courier forms.',
        variant: 'success',
      });
      setTimeout(() => setCopiedMode(null), 2200);
    } catch {
      toast({
        title: 'Clipboard unavailable',
        description: 'Please highlight and copy the address text manually.',
        variant: 'danger',
      });
    }
  };

  return (
    <div
      className="flex flex-col justify-between gap-4 rounded-[22px] border border-neutral-200 bg-neutral-0 p-5 sm:flex-row sm:items-center"
      data-testid="portal-address-card"
    >
      <div className="flex items-start gap-3.5 min-w-0">
        <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-signal-100 text-ink">
          <MapPin className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-lab text-[11px] font-bold uppercase tracking-wider text-steel-600">
              OFFICIAL JAKARTA PUSAT BUSINESS ADDRESS
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-cloud-50 px-2 py-0.5 font-lab text-[10px] font-bold text-navy-900">
              <Building2 className="h-3 w-3 text-steel-600" />
              SKDP: {domicileNumber}
            </span>
          </div>
          <p className="mt-1 text-sm font-bold text-navy-900">
            {buildingName} · {streetAddress}, {district}, {city} {postalCode}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Verified commercial-zoned address for PT/CV registration, OSS/NIB, bank correspondence,
            and courier delivery.
          </p>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="primary"
          onClick={() => void handleCopy('full')}
          data-testid="portal-copy-address-btn"
        >
          {copiedMode === 'full' ? (
            <>
              <Check className="h-3.5 w-3.5" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              Copy address
            </>
          )}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void handleCopy('oss')}
        >
          {copiedMode === 'oss' ? (
            <>
              <Check className="h-3.5 w-3.5 text-success" />
              OSS copied
            </>
          ) : (
            'Copy for OSS / NIB'
          )}
        </Button>
        <Button size="sm" variant="ghost" asChild>
          <Link href="/portal/documents/domicile-letter">
            <FileText className="h-3.5 w-3.5 text-steel-600" />
            SKDP
          </Link>
        </Button>
      </div>
    </div>
  );
}

