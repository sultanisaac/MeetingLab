'use client';

import * as React from 'react';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import type { Location } from '@/domain/schemas';

interface HubGeoSpec {
  id: string;
  label: string;
  query: string;
  zoom: number;
  subtitle: string;
}

const HUB_GEO: Record<string, HubGeoSpec> = {
  all: {
    id: 'all',
    label: 'All Central Jakarta',
    query: '-6.1885,106.8285',
    zoom: 14,
    subtitle: 'Menteng · Kebon Sirih · Thamrin (Jakarta Pusat)',
  },
  'loc-kebon-sirih': {
    id: 'loc-kebon-sirih',
    label: 'Kebon Sirih',
    query: 'Jl. Kebon Sirih, Jakarta Pusat',
    zoom: 16,
    subtitle: 'Gedung Meridian Axis · 5m to KRL Gondangdia',
  },
  'loc-menteng': {
    id: 'loc-menteng',
    label: 'Menteng',
    query: 'Jl. Teuku Umar, Menteng, Jakarta Pusat',
    zoom: 16,
    subtitle: 'Menara Cendana Suites · 6m to KRL Gondangdia',
  },
  'loc-thamrin': {
    id: 'loc-thamrin',
    label: 'Thamrin',
    query: 'Bundaran HI, Jl. M.H. Thamrin, Jakarta Pusat',
    zoom: 16,
    subtitle: 'Wisma Sinyal Karya · 3m to MRT Bundaran HI',
  },
};

export function JakartaGoogleMap({
  locations,
  heightClass = 'h-[360px] sm:h-[420px]',
  defaultHub = 'all',
}: {
  locations: Location[];
  heightClass?: string;
  defaultHub?: string;
}) {
  const [activeId, setActiveId] = React.useState<string>(defaultHub);

  const tabs = React.useMemo(
    () => [
      HUB_GEO.all,
      ...locations
        .map((loc) => HUB_GEO[loc.id])
        .filter((item): item is HubGeoSpec => Boolean(item)),
    ],
    [locations],
  );

  const current = HUB_GEO[activeId] ?? HUB_GEO.all;
  const activeLocation = locations.find((l) => l.id === activeId) ?? null;

  const embedSrc = `https://maps.google.com/maps?q=${encodeURIComponent(
    current.query,
  )}&t=&z=${current.zoom}&ie=UTF8&iwloc=&output=embed&hl=en`;

  const externalMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    current.query,
  )}`;

  return (
    <div
      data-testid="jakarta-google-map"
      className="flex h-full flex-col overflow-hidden rounded-[22px] border border-neutral-200 bg-neutral-0 shadow-xs"
    >
      {/* Top Interactive Hub Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 bg-cloud-50 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Select Central Jakarta hub on Google Maps">
          {tabs.map((tab) => {
            const active = activeId === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveId(tab.id)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-signal-500 text-ink'
                    : 'border border-neutral-200 bg-neutral-0 text-navy-900 hover:bg-mist-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <a
          href={externalMapsUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-lab text-[11px] font-semibold text-steel-600 hover:text-navy-900"
        >
          <Navigation className="h-3 w-3" />
          Open Maps
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      {/* Embedded Live Google Map */}
      <div className={`relative w-full flex-grow bg-mist-100 ${heightClass}`}>
        <iframe
          key={embedSrc}
          title={`Google Maps view of ${current.label}, Central Jakarta`}
          src={embedSrc}
          loading="lazy"
          allowFullScreen
          referrerPolicy="no-referrer-when-downgrade"
          className="absolute inset-0 h-full w-full border-0"
        />
      </div>

      {/* Bottom Caption Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 bg-neutral-0 px-4 py-2.5 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-steel-600" />
          <span className="truncate font-semibold text-navy-900">
            {activeLocation
              ? `${activeLocation.name} · ${activeLocation.buildingName}, ${activeLocation.streetAddress}`
              : current.subtitle}
          </span>
        </div>
        <span className="shrink-0 font-lab text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          GOOGLE MAPS · JAKARTA PUSAT
        </span>
      </div>
    </div>
  );
}

