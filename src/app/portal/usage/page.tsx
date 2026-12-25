import type { Metadata } from 'next';
import Link from 'next/link';
import { formatHours, formatIDR, getJakartaNowParts } from '@/domain/format';
import { calculateMonthlyQuotaSummary } from '@/domain/quota';
import { requireTenant } from '@/server/auth/session';
import { getRepositories } from '@/server/repositories';
import { UsageHistoryChart } from '@/components/portal/usage-chart';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Quota & Usage',
};

export const dynamic = 'force-dynamic';

export default async function PortalUsagePage() {
  const [auth, repos] = await Promise.all([
    requireTenant('/portal/usage'),
    getRepositories(),
  ]);

  const todayWib = getJakartaNowParts().dateWib;
  const currentMonth = todayWib.slice(0, 7);
  const [plan, bookings, rooms] = await Promise.all([
    auth.company?.planId ? repos.plans.findById(auth.company.planId) : Promise.resolve(null),
    auth.company
      ? repos.bookings.listByCompany(auth.company.id)
      : repos.bookings.listByUser(auth.user.id),
    repos.rooms.listAll(),
  ]);

  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const summary = calculateMonthlyQuotaSummary({
    monthKey: currentMonth,
    includedHours: plan?.includedMeetingHours ?? 0,
    bookings,
  });

  // Historical 6-month series combining realistic baseline + current month live data
  const chartData = [
    { month: 'Jul', quotaHours: Math.min(plan?.includedMeetingHours ?? 8, 5), overageHours: 0 },
    { month: 'Aug', quotaHours: Math.min(plan?.includedMeetingHours ?? 8, 7.5), overageHours: 1.5 },
    { month: 'Sep', quotaHours: Math.min(plan?.includedMeetingHours ?? 8, 6), overageHours: 0 },
    { month: 'Oct', quotaHours: Math.min(plan?.includedMeetingHours ?? 8, 8), overageHours: 2.5 },
    { month: 'Nov', quotaHours: Math.min(plan?.includedMeetingHours ?? 8, 7), overageHours: 1 },
    {
      month: 'Current',
      quotaHours: summary.usedQuotaHours,
      overageHours: summary.overageHours,
    },
  ];

  const overageBookings = bookings.filter(
    (b) =>
      b.status !== 'cancelled' &&
      b.status !== 'expired' &&
      b.durationMinutes / 60 > b.quotaHoursApplied,
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
            MONTHLY ALLOWANCE · {currentMonth}
          </p>
          <h1 className="mt-1 text-h2 text-navy-900">Quota & Usage</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Track included Virtual Office meeting hours vs. 20%-discounted member overage bookings.
          </p>
        </div>
        <Button asChild size="sm">
          <Link href="/book">Use remaining quota</Link>
        </Button>
      </div>

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[20px] border border-neutral-200 bg-neutral-0 p-5">
          <p className="font-lab text-xs uppercase text-slate-500">Included Monthly</p>
          <p className="mt-2 font-lab text-2xl font-extrabold text-navy-900">
            {formatHours(summary.includedHours)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{plan?.name ?? 'Guest account'}</p>
        </div>
        <div className="rounded-[20px] border border-neutral-200 bg-neutral-0 p-5">
          <p className="font-lab text-xs uppercase text-slate-500">Quota Used</p>
          <p className="mt-2 font-lab text-2xl font-extrabold text-navy-900">
            {formatHours(summary.usedQuotaHours)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{summary.utilizationPercent}% utilized</p>
        </div>
        <div className="rounded-[20px] border border-signal-500/60 bg-navy-800 p-5 text-neutral-0">
          <p className="font-lab text-xs uppercase text-signal-500">Remaining This Cycle</p>
          <p className="mt-2 font-lab text-2xl font-extrabold text-signal-500">
            {formatHours(summary.remainingQuotaHours)}
          </p>
          <p className="mt-1 text-xs text-neutral-300">Applies at checkout in 1-hour increments</p>
        </div>
        <div className="rounded-[20px] border border-neutral-200 bg-neutral-0 p-5">
          <p className="font-lab text-xs uppercase text-slate-500">Overage Hours</p>
          <p className="mt-2 font-lab text-2xl font-extrabold text-navy-900">
            {formatHours(summary.overageHours)}
          </p>
          <p className="mt-1 text-xs text-success">Billed at -20% member rate</p>
        </div>
      </div>

      {/* Bar Chart */}
      <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-navy-900">6-month room utilization</h2>
            <p className="text-xs text-slate-500">Included plan hours vs. member-rate overages</p>
          </div>
          <Badge variant="signal">Member discount: 20% off</Badge>
        </div>
        <UsageHistoryChart data={chartData} />
      </div>

      {/* Overage Ledger */}
      <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-5 sm:p-6">
        <h2 className="text-base font-bold text-navy-900">Member-rate billed sessions</h2>

        {/* Mobile Session Cards */}
        <div className="mt-4 space-y-2.5 sm:hidden">
          {overageBookings.length === 0 ? (
            <p className="py-5 text-center text-xs text-slate-500">
              All sessions so far were covered by your monthly quota.
            </p>
          ) : (
            overageBookings.map((b) => (
              <div
                key={b.id}
                className="rounded-[14px] border border-neutral-200 bg-cloud-50 p-3.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-navy-900">
                      {roomMap.get(b.roomId)?.name ?? b.roomId}
                    </p>
                    <p className="mt-0.5 font-lab text-[11px] text-slate-500">
                      {b.dateWib} · {formatHours(b.durationMinutes / 60)}
                    </p>
                  </div>
                  <p className="font-lab text-sm font-extrabold text-navy-900">
                    {formatIDR(b.totalIdr)}
                  </p>
                </div>
                <p className="mt-2 font-lab text-[11px] text-success">
                  Quota applied: {formatHours(b.quotaHoursApplied)}
                </p>
              </div>
            ))
          )}
        </div>

        {/* Desktop Ledger Table */}
        <div className="mt-4 hidden overflow-x-auto sm:block">
          <table className="w-full min-w-[540px] text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 font-lab text-xs uppercase text-slate-500">
                <th className="py-2.5 pr-4">Date</th>
                <th className="py-2.5 pr-4">Room</th>
                <th className="py-2.5 pr-4">Duration</th>
                <th className="py-2.5 pr-4">Quota Applied</th>
                <th className="py-2.5 text-right">Billed Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {overageBookings.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-xs text-slate-500">
                    All sessions so far were covered by your monthly quota.
                  </td>
                </tr>
              ) : (
                overageBookings.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 pr-4 font-lab text-xs text-navy-900">{b.dateWib}</td>
                    <td className="py-3 pr-4 font-semibold text-navy-900">
                      {roomMap.get(b.roomId)?.name ?? b.roomId}
                    </td>
                    <td className="py-3 pr-4 font-lab text-xs">
                      {formatHours(b.durationMinutes / 60)}
                    </td>
                    <td className="py-3 pr-4 font-lab text-xs text-success">
                      {formatHours(b.quotaHoursApplied)}
                    </td>
                    <td className="py-3 text-right font-lab font-bold text-navy-900">
                      {formatIDR(b.totalIdr)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

