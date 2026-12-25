import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  Users,
} from 'lucide-react';
import {
  formatDateWibReadable,
  formatHours,
  formatIDR,
  formatTimeRangeWib,
} from '@/domain/format';
import { getCurrentAuth } from '@/server/auth/session';
import { getAppConfig } from '@/server/config';
import { getRepositories } from '@/server/repositories';
import { DemoBanner } from '@/components/layout/demo-banner';
import { MarketingHeader } from '@/components/layout/marketing-header';
import { MarketingFooter } from '@/components/layout/marketing-footer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Booking Confirmed',
};

export const dynamic = 'force-dynamic';

export default async function BookingSuccessPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [config, repos, auth] = await Promise.all([
    Promise.resolve(getAppConfig()),
    getRepositories(),
    getCurrentAuth(),
  ]);

  const booking = await repos.bookings.findById(id);
  if (!booking) notFound();

  const [room, location, invoice, userBookings] = await Promise.all([
    repos.rooms.findById(booking.roomId),
    repos.locations.findById(booking.locationId),
    booking.invoiceId ? repos.billing.findInvoiceById(booking.invoiceId) : Promise.resolve(null),
    repos.bookings.listByUser(booking.userId),
  ]);

  const linkedBookingsMap = new Map([[booking.id, booking]]);
  if (booking.invoiceId) {
    for (const sibling of userBookings) {
      if (sibling.invoiceId === booking.invoiceId) {
        linkedBookingsMap.set(sibling.id, sibling);
      }
    }
  }
  const linkedBookings = [...linkedBookingsMap.values()].sort((a, b) =>
    a.dateWib !== b.dateWib
      ? a.dateWib.localeCompare(b.dateWib)
      : a.startMinute - b.startMinute,
  );
  const totalDurationHours =
    linkedBookings.reduce((sum, b) => sum + b.durationMinutes, 0) / 60;
  const totalQuotaApplied = linkedBookings.reduce((sum, b) => sum + b.quotaHoursApplied, 0);
  const displayTotalIdr = invoice?.totalIdr ?? linkedBookings.reduce((sum, b) => sum + b.totalIdr, 0);

  return (
    <div className="flex min-h-screen flex-col">
      <DemoBanner enabled={config.demoMode} />
      <MarketingHeader
        userSummary={auth ? { name: auth.user.name, role: auth.user.role } : null}
      />
      <main className="flex-1 bg-cloud-50 py-12 sm:py-16">
        <div className="mx-auto max-w-2xl px-4 sm:px-6">
          <div className="overflow-hidden rounded-[24px] border border-neutral-200 bg-neutral-0 shadow-[var(--shadow-floating)]">
            {/* Confirmed Navy Header */}
            <div className="bg-navy-800 px-6 py-8 text-center text-neutral-0 sm:px-8">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/20 text-success ring-4 ring-success/25">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <p className="mt-4 font-lab text-xs font-bold uppercase tracking-widest text-signal-500">
                CONFIRMED · {booking.bookingCode}
              </p>
              <h1 className="mt-1.5 text-h2 text-neutral-0">Your room is locked in</h1>
              <p className="mt-2 text-sm text-neutral-300">
                A confirmation receipt and calendar details have been logged to the Demo Inbox for{' '}
                <span className="font-semibold text-neutral-0">{booking.bookerEmail}</span>.
              </p>
            </div>

            {/* Summary Body */}
            <div className="p-6 sm:p-8">
              <div className="grid gap-4 rounded-[16px] bg-cloud-50 p-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="font-lab text-[11px] uppercase text-slate-500">Meeting Room</p>
                  <p className="mt-1 font-bold text-navy-900">
                    {room?.name ?? booking.roomId} ({room?.code})
                  </p>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5 text-steel-600" />
                    {location?.name} · {location?.buildingName}
                  </p>
                </div>

                <div>
                  <p className="font-lab text-[11px] uppercase text-slate-500">Date & Time (WIB)</p>
                  <div className="mt-1 space-y-1">
                    {linkedBookings.map((item) => (
                      <div key={item.id}>
                        <p className="font-lab text-xs font-bold text-navy-900">
                          {formatDateWibReadable(item.dateWib)}
                        </p>
                        <p className="inline-flex items-center gap-1 font-lab text-xs text-steel-600">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          {formatTimeRangeWib(item.startMinute, item.endMinute)}
                        </p>
                      </div>
                    ))}
                  </div>
                  <p className="mt-1 font-lab text-[11px] font-semibold text-slate-500">
                    Total: {formatHours(totalDurationHours)}
                  </p>
                </div>

                <div>
                  <p className="font-lab text-[11px] uppercase text-slate-500">Session</p>
                  <p className="mt-1 font-semibold text-navy-900">{booking.title}</p>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                    <Users className="h-3.5 w-3.5" /> {booking.attendees} attendees
                  </p>
                </div>

                <div>
                  <p className="font-lab text-[11px] uppercase text-slate-500">Payment</p>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="font-lab font-extrabold text-navy-900">
                      {formatIDR(displayTotalIdr)}
                    </span>
                    <Badge variant="success">Paid</Badge>
                  </div>
                  <p className="mt-0.5 font-lab text-xs text-slate-500">
                    {invoice?.invoiceNumber ?? booking.bookingCode} ·{' '}
                    {invoice?.paymentChannel ?? 'Plan Quota'}
                  </p>
                </div>
              </div>

              {totalQuotaApplied > 0 ? (
                <p className="mt-4 rounded-[12px] border border-success/30 bg-success/10 px-4 py-2.5 text-xs font-medium text-success">
                  {formatHours(totalQuotaApplied)} deducted from your monthly Virtual Office
                  meeting quota.
                </p>
              ) : null}

              {/* Actions */}
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Button asChild variant="outline" size="lg" className="sm:flex-1">
                  <a href={`/api/bookings/${booking.id}/ics`} download>
                    <CalendarPlus className="h-4 w-4 text-steel-600" />
                    Add to calendar (.ics)
                  </a>
                </Button>
                <Button asChild size="lg" className="sm:flex-1">
                  <Link href={auth ? '/portal/bookings' : '/login?next=/portal/bookings'}>
                    Go to portal
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>

              {invoice ? (
                <div className="mt-4 text-center">
                  <Link
                    href={`/portal/billing/invoices/${invoice.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-steel-600 hover:text-navy-900"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Open printable invoice ({invoice.invoiceNumber})
                  </Link>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}

