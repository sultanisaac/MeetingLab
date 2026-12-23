import Link from 'next/link';
import { MapPin, Clock, ArrowUpRight } from 'lucide-react';
import { BrandLogo } from './brand-logo';
import { getDictionary, type SupportedLocale } from '@/i18n';

export function MarketingFooter({ locale = 'en' }: { locale?: SupportedLocale }) {
  const copy = getDictionary(locale).common;
  return (
    <footer className="no-print border-t border-line-400/40 bg-navy-950 text-neutral-200">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <BrandLogo dark />
            <p className="text-sm leading-relaxed text-neutral-300">
              {copy.footer.tagline}
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-line-400/60 bg-navy-900 px-3 py-1 font-lab text-[11px] text-signal-500">
              <Clock className="h-3.5 w-3.5" />
              Mon–Sat · 08:00–20:00 WIB
            </div>
          </div>

          <div>
            <h2 className="font-lab text-xs font-bold uppercase tracking-wider text-signal-500">
              Platform
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/virtual-office" className="text-neutral-300 hover:text-neutral-0">
                  Virtual Office Jakarta Pusat
                </Link>
              </li>
              <li>
                <Link href="/rooms" className="text-neutral-300 hover:text-neutral-0">
                  Hourly Meeting Rooms
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="text-neutral-300 hover:text-neutral-0">
                  Plans & Pricing (IDR)
                </Link>
              </li>
              <li>
                <Link href="/book" className="text-neutral-300 hover:text-neutral-0">
                  Instant Room Booking
                </Link>
              </li>
              <li>
                <Link href="/contact" className="text-neutral-300 hover:text-neutral-0">
                  Book a Tour
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-lab text-xs font-bold uppercase tracking-wider text-signal-500">
              Central Jakarta Hubs
            </h2>
            <ul className="mt-4 space-y-3 text-xs leading-relaxed text-neutral-300">
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-signal-500" />
                <span>
                  <strong className="text-neutral-0">Menteng</strong> — Menara Cendana Suites, Jl.
                  Teuku Umar Kav. 48
                </span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-signal-500" />
                <span>
                  <strong className="text-neutral-0">Kebon Sirih</strong> — Gedung Meridian Axis,
                  Jl. Kebon Sirih Barat No. 112
                </span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-signal-500" />
                <span>
                  <strong className="text-neutral-0">Thamrin</strong> — Wisma Sinyal Karya, Jl.
                  M.H. Thamrin Kav. 84
                </span>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-lab text-xs font-bold uppercase tracking-wider text-signal-500">
              Demo Access
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1 text-neutral-300 hover:text-signal-500"
                >
                  Tenant Portal Login <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </li>
              <li>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1 text-neutral-300 hover:text-signal-500"
                >
                  Admin Console Login <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </li>
              <li>
                <Link href="/terms" className="text-neutral-300 hover:text-neutral-0">
                  Terms of Service (Demo)
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="text-neutral-300 hover:text-neutral-0">
                  Privacy Policy (Demo)
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-line-400/40 pt-6 text-xs text-neutral-400 sm:flex-row sm:items-center">
          <p>{copy.footer.copyright}</p>
          <p className="font-lab text-neutral-400">
            WIB (Asia/Jakarta) · IDR · Xendit Test Ready
          </p>
        </div>
      </div>
    </footer>
  );
}

