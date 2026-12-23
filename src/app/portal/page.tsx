import type { Metadata } from 'next';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  FileDown,
  Mail,
  Plus,
  ScanLine,
} from 'lucide-react';
import {
  formatDateWibReadable,
  formatHours,
  formatIDR,
  formatIsoToWib,
  formatTimeRangeWib,
  getJakartaNowParts,
} from '@/domain/format';
import { calculateMonthlyQuotaSummary } from '@/domain/quota';
import { requireTenant } from '@/server/auth/session';
import { getRepositories } from '@/server/repositories';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MailDropBadge } from '@/components/motion/blueprint-signal';
import { CopyAddressCard } from '@/components/portal/copy-address-card';

export const metadata: Metadata = {
  title: 'Tenant Portal Dashboard',
};

export const dynamic = 'force-dynamic';

export default async function PortalDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ onboarding?: string }>;
}) {
  const [query, auth, repos] = await Promise.all([
    searchParams,
    requireTenant('/portal'),
    getRepositories(),
  ]);

  const todayWib = getJakartaNowParts().dateWib;
  const monthKey = todayWib.slice(0, 7);
  const company = auth.company;

  const [plan, subscription, location, bookings, mailItems, invoices, rooms] = await Promise.all([
    company?.planId ? repos.plans.findById(company.planId) : Promise.resolve(null),
    company ? repos.subscriptions.findByCompanyId(company.id) : Promise.resolve(null),
    company ? repos.locations.findById(company.addressLocationId) : Promise.resolve(null),
    company
      ? repos.bookings.listByCompany(company.id)
      : repos.bookings.listByUser(auth.user.id),
    company ? repos.mail.listByCompany(company.id) : Promise.resolve([]),
    company
      ? repos.billing.listInvoicesByCompany(company.id)
      : repos.billing.listInvoicesByUser(auth.user.id),
    repos.rooms.listAll(),
  ]);

  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const quota = calculateMonthlyQuotaSummary({
    monthKey,
    includedHours: plan?.includedMeetingHours ?? 0,
    bookings,
  });

  const upcomingBookings = bookings
    .filter(
      (b) =>
        (b.status === 'confirmed' || b.status === 'checked_in') &&
        b.dateWib >= todayWib,
    )
    .sort((a, b) =>
      a.dateWib !== b.dateWib
        ? a.dateWib.localeCompare(b.dateWib)
        : a.startMinute - b.startMinute,
    );

  const awaitingMail = mailItems.filter(
    (m) => m.status === 'arrived' || m.status === 'scan_requested',
  );
  const unpaidInvoices = invoices.filter(
    (i) => i.status === 'pending' || i.status === 'overdue',
  );
  const unpaidTotal = unpaidInvoices.reduce((s, i) => s + i.totalIdr, 0);

  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference * (1 - Math.min(100, quota.utilizationPercent) / 100);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Greeting & Quick Actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
            TENANT PORTAL · {todayWib} WIB
          </p>
          <h1 className="mt-1 text-h2 text-navy-900">
            Welcome back, {auth.user.name.split(' ')[0]}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {company?.name ?? 'Guest Account'} · {location?.buildingName ?? 'Central Jakarta'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm">
            <Link href="/book">
              <Plus className="h-4 w-4" />
              Book room
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/portal/mail">
              <ScanLine className="h-4 w-4 text-steel-600" />
              Request mail scan
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/portal/documents/domicile-letter">
              <FileDown className="h-4 w-4 text-steel-600" />
              Domicile letter
            </Link>
          </Button>
        </div>
      </div>

      {/* Onboarding Checklist for Newly Activated Subscribers */}
      {query.onboarding === '1' ? (
        <div
          data-testid="portal-onboarding-banner"
          className="rounded-[20px] border border-success/40 bg-success/10 p-5"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
            <div>
              <h2 className="text-base font-bold text-navy-900">
                Your {plan?.name ?? 'Virtual Office'} subscription is live!
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Your Central Jakarta domicile number ({company?.domicileNumber}) and monthly meeting
                quota ({plan?.includedMeetingHours ?? 0} h) are ready. Next steps: download your
                Domicile Letter, book your first room, or invite teammates.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {/* Unpaid Invoice Alert */}
      {unpaidInvoices.length > 0 ? (
        <div className="flex flex-col justify-between gap-3 rounded-[18px] border border-danger/35 bg-danger/8 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
            <div>
              <p className="text-sm font-bold text-navy-900">
                {unpaidInvoices.length} unpaid invoice{unpaidInvoices.length > 1 ? 's' : ''} totaling{' '}
                <span className="font-lab">{formatIDR(unpaidTotal)}</span>
              </p>
              <p className="text-xs text-slate-500">
                Settle via Xendit QRIS or Virtual Account to keep auto-billing and room quota active.
              </p>
            </div>
          </div>
          <Button asChild size="sm" variant="danger">
            <Link href="/portal/billing">Review & pay now</Link>
          </Button>
        </div>
      ) : null}

      {/* Official Central Jakarta Address 1-Click Copy Bar */}
      {company && location ? (
        <CopyAddressCard
          companyName={company.name}
          domicileNumber={company.domicileNumber}
          buildingName={location.buildingName}
          streetAddress={location.streetAddress}
          district={location.district}
          city={location.city}
          postalCode={location.postalCode}
        />
      ) : null}

      {/* Top KPI Cards: Plan Card + Quota Ring + Mail Signal */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Plan Card */}
        <div className="flex flex-col justify-between rounded-[22px] border border-line-400/50 bg-navy-800 p-6 text-neutral-0 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-lab text-xs font-bold uppercase tracking-wider text-signal-500">
                ACTIVE PLAN
              </span>
              <Badge
                variant={
                  subscription?.status === 'active'
                    ? 'signalDark'
                    : subscription
                      ? 'danger'
                      : 'neutralDark'
                }
                className="capitalize"
              >
                {subscription?.status ?? 'Guest'}
              </Badge>
            </div>

            <h2 className="mt-3 text-2xl font-extrabold" data-testid="portal-plan-name">
              {plan?.name ?? 'Guest Pay-per-Booking'}
            </h2>
            <p className="mt-1 text-xs text-neutral-300">
              {location
                ? `${location.buildingName}, ${location.streetAddress}, ${location.city}`
                : 'Upgrade to activate your Jakarta Pusat business address.'}
            </p>
          </div>

          <div className="mt-6 flex items-end justify-between border-t border-line-400/40 pt-4 text-xs">
            <div>
              <p className="text-neutral-400">Next renewal</p>
              <p className="mt-0.5 font-lab font-bold text-neutral-0">
                {subscription ? subscription.nextBillingDate : 'No active subscription'}
              </p>
            </div>
            <Link
              href={plan ? '/portal/billing' : '/pricing'}
              className="inline-flex items-center gap-1 font-semibold text-signal-500 hover:underline"
            >
              {plan ? 'Manage billing' : 'Choose a plan'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Meeting Hours Quota Ring */}
        <div className="flex items-center gap-5 rounded-[22px] border border-neutral-200 bg-neutral-0 p-6 lg:col-span-4">
          <div className="relative flex h-26 w-26 shrink-0 items-center justify-center">
            <svg className="h-26 w-26 -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r={ringRadius}
                fill="none"
                stroke="#E9EBED"
                strokeWidth="9"
              />
              <circle
                cx="50"
                cy="50"
                r={ringRadius}
                fill="none"
                stroke="#FDC417"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <div className="absolute text-center">
              <span className="font-lab text-lg font-extrabold text-navy-900">
                {quota.utilizationPercent}%
              </span>
            </div>
          </div>

          <div className="min-w-0">
            <p className="font-lab text-[11px] font-bold uppercase tracking-wider text-steel-600">
              MONTHLY QUOTA
            </p>
            <p className="mt-1 text-lg font-extrabold text-navy-900">
              {formatHours(quota.usedQuotaHours)} of {formatHours(quota.includedHours)} used
            </p>
            <p className="mt-1 text-xs text-slate-500">
              <strong className="font-lab text-navy-900">
                {formatHours(quota.remainingQuotaHours)}
              </strong>{' '}
              left this month · extra hours 20% off.
            </p>
            <Link
              href="/portal/usage"
              className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-steel-600 hover:text-navy-900"
            >
              Usage history <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Mail Drop Signal Card */}
        <div className="flex flex-col justify-between rounded-[22px] border border-neutral-200 bg-neutral-0 p-6 lg:col-span-3">
          <MailDropBadge count={awaitingMail.length} label="Mailroom Inbox" />
          <div className="mt-4 text-xs text-slate-500">
            <p>
              <strong className="font-lab text-navy-900">{mailItems.length}</strong> total items
              logged at {location?.shortName ?? 'Jakarta Pusat'}.
            </p>
            <Link
              href="/portal/mail"
              className="mt-2 inline-flex items-center gap-1 font-bold text-steel-600 hover:text-navy-900"
            >
              Open Mail & Packages <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Bottom 2 Columns: Upcoming Bookings & Latest Mail Items */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Upcoming Bookings */}
        <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-6">
          <div className="flex items-center justify-between border-b border-neutral-200 pb-4">
            <h2 className="inline-flex items-center gap-2 text-base font-bold text-navy-900">
              <CalendarDays className="h-4 w-4 text-steel-600" />
              Upcoming room bookings
            </h2>
            <Link
              href="/portal/bookings"
              className="text-xs font-bold text-steel-600 hover:text-navy-900"
            >
              View all
            </Link>
          </div>

          {upcomingBookings.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-slate-500">No upcoming meetings booked yet.</p>
              <Button asChild size="sm" className="mt-3">
                <Link href="/book">Book a room now</Link>
              </Button>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {upcomingBookings.slice(0, 4).map((b) => {
                const room = roomMap.get(b.roomId);
                return (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-3 rounded-[14px] border border-neutral-200 bg-cloud-50 p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-navy-900">{b.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {room?.name ?? b.roomId} ({room?.code})
                      </p>
                      <p className="mt-1 font-lab text-[11px] font-semibold text-steel-600">
                        {formatDateWibReadable(b.dateWib)} ·{' '}
                        {formatTimeRangeWib(b.startMinute, b.endMinute)}
                      </p>
                    </div>
                    <Badge variant="success" className="shrink-0 capitalize">
                      {b.status.replace('_', ' ')}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Latest Mail Items */}
        <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-6">
          <div className="flex items-center justify-between border-b border-neutral-200 pb-4">
            <h2 className="inline-flex items-center gap-2 text-base font-bold text-navy-900">
              <Mail className="h-4 w-4 text-steel-600" />
              Latest mail & packages
            </h2>
            <Link
              href="/portal/mail"
              className="text-xs font-bold text-steel-600 hover:text-navy-900"
            >
              Open mailroom
            </Link>
          </div>

          {mailItems.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No mail logged for your company yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {mailItems.slice(0, 4).map((item) => (
                <Link
                  key={item.id}
                  href={`/portal/mail?item=${item.id}`}
                  className="flex items-center justify-between gap-3 rounded-[14px] border border-neutral-200 bg-cloud-50 p-3.5 transition-colors hover:border-navy-700"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-navy-900">{item.sender}</p>
                    <p className="truncate text-xs text-slate-500">{item.subject}</p>
                    <p className="mt-1 font-lab text-[11px] text-neutral-500">
                      {formatIsoToWib(item.receivedAt)} WIB
                    </p>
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
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

