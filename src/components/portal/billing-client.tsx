'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowUpRight,
  CreditCard,
  FileText,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { formatIDR } from '@/domain/format';
import { calculatePlanProration } from '@/domain/pricing';
import type { BillingCycle, Invoice, Plan, PlanId, Subscription } from '@/domain/schemas';
import {
  cancelSubscriptionAction,
  changeSubscriptionPlanAction,
  payPendingInvoiceAction,
} from '@/server/actions/portal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';

export function PortalBillingClient({
  plans,
  currentPlan,
  subscription,
  invoices,
}: {
  plans: Plan[];
  currentPlan: Plan | null;
  subscription: Subscription | null;
  invoices: Invoice[];
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [changeModalOpen, setChangeModalOpen] = React.useState(false);
  const [targetPlanId, setTargetPlanId] = React.useState<PlanId>(
    currentPlan?.id ?? 'business',
  );
  const [targetCycle, setTargetCycle] = React.useState<BillingCycle>(
    subscription?.cycle ?? 'monthly',
  );
  const [cancelModalOpen, setCancelModalOpen] = React.useState(false);
  const [busyKey, setBusyKey] = React.useState<string | null>(null);

  const selectedPlan = plans.find((p) => p.id === targetPlanId) ?? plans[1];
  const currentPrice = currentPlan
    ? subscription?.cycle === 'yearly'
      ? currentPlan.yearlyPriceIdr
      : currentPlan.monthlyPriceIdr
    : 0;
  const nextPrice =
    targetCycle === 'yearly' ? selectedPlan.yearlyPriceIdr : selectedPlan.monthlyPriceIdr;

  const proration = calculatePlanProration({
    currentPeriodPriceIdr: currentPrice,
    newPeriodPriceIdr: nextPrice,
    totalPeriodDays: subscription?.cycle === 'yearly' ? 365 : 30,
    remainingDays: subscription?.cycle === 'yearly' ? 180 : 16,
  });

  const handlePayInvoice = async (invoiceId: string) => {
    setBusyKey(`pay-${invoiceId}`);
    try {
      const res = await payPendingInvoiceAction(invoiceId);
      if (!res.ok || !res.redirectUrl) {
        toast({ title: 'Could not launch checkout', description: res.error, variant: 'danger' });
        return;
      }
      router.push(res.redirectUrl);
    } finally {
      setBusyKey(null);
    }
  };

  const handleApplyPlanChange = async () => {
    setBusyKey('change-plan');
    try {
      const res = await changeSubscriptionPlanAction({
        newPlanId: targetPlanId,
        newCycle: targetCycle,
      });
      if (!res.ok) {
        toast({ title: 'Plan change failed', description: res.error, variant: 'danger' });
        return;
      }
      setChangeModalOpen(false);
      if (res.redirectUrl) {
        router.push(res.redirectUrl);
        return;
      }
      toast({ title: 'Subscription updated', description: res.message, variant: 'success' });
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  };

  const handleRetentionChoice = async (
    choice: 'keep_discount' | 'downgrade_starter' | 'cancel_end_of_period',
  ) => {
    setBusyKey(`cancel-${choice}`);
    try {
      const res = await cancelSubscriptionAction(choice);
      if (!res.ok) {
        toast({ title: 'Action failed', description: res.error, variant: 'danger' });
        return;
      }
      setCancelModalOpen(false);
      toast({ title: 'Subscription updated', description: res.message, variant: 'success' });
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
          SUBSCRIPTION & XENDIT BILLING
        </p>
        <h1 className="mt-1 text-h2 text-navy-900">Billing & Invoices</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Manage your Virtual Office tier, preview proration, settle open invoices, or print PDF
          tax receipts.
        </p>
      </div>

      {/* Current Subscription Summary */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-[22px] border border-line-400/50 bg-navy-800 p-6 text-neutral-0 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-lab text-xs font-bold uppercase tracking-wider text-signal-500">
              CURRENT SUBSCRIPTION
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
              {subscription
                ? subscription.cancelAtPeriodEnd
                  ? 'Cancels at period end'
                  : subscription.status
                : 'Guest account'}
            </Badge>
          </div>

          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-2xl font-extrabold">{currentPlan?.name ?? 'No Active Plan'}</h2>
            {currentPlan && subscription ? (
              <p className="font-lab text-lg font-extrabold text-signal-500">
                {formatIDR(
                  subscription.cycle === 'yearly'
                    ? currentPlan.yearlyPriceIdr
                    : currentPlan.monthlyPriceIdr,
                )}
                <span className="text-xs font-normal text-neutral-300">
                  /{subscription.cycle === 'yearly' ? 'yr' : 'mo'}
                </span>
              </p>
            ) : null}
          </div>

          {subscription ? (
            <div className="mt-4 grid gap-3 border-t border-line-400/40 pt-4 text-xs sm:grid-cols-2">
              <div>
                <p className="text-neutral-400">Current period</p>
                <p className="mt-0.5 font-lab font-semibold">
                  {subscription.currentPeriodStart} → {subscription.currentPeriodEnd}
                </p>
              </div>
              <div>
                <p className="text-neutral-400">Next auto-billing</p>
                <p className="mt-0.5 font-lab font-semibold">{subscription.nextBillingDate}</p>
              </div>
            </div>
          ) : null}

          <div className="mt-5 flex flex-wrap gap-2.5">
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={() => setChangeModalOpen(true)}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {subscription ? 'Upgrade / switch cycle' : 'Choose a plan'}
            </Button>
            {subscription && !subscription.cancelAtPeriodEnd ? (
              <Button
                type="button"
                size="sm"
                variant="outlineDark"
                onClick={() => setCancelModalOpen(true)}
              >
                Cancel subscription
              </Button>
            ) : null}
          </div>
        </div>

        {/* Payment Method Summary */}
        <div className="flex flex-col justify-between rounded-[22px] border border-neutral-200 bg-neutral-0 p-6 lg:col-span-5">
          <div>
            <div className="flex items-center gap-2 text-steel-600">
              <CreditCard className="h-4 w-4" />
              <span className="font-lab text-xs font-bold uppercase tracking-wider">
                PAYMENT METHOD (XENDIT)
              </span>
            </div>
            <p className="mt-3 text-base font-bold text-navy-900">
              {subscription?.paymentMethodSummary ?? 'QRIS / Virtual Account (Pay per invoice)'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Invoices are generated automatically with Indonesian PPN 11%. Supports QRIS, BCA /
              Mandiri / BNI / BRI Virtual Accounts, OVO, DANA, GoPay, and corporate cards.
            </p>
          </div>
          {subscription?.status === 'retrying' || subscription?.status === 'past_due' ? (
            <div className="mt-4 rounded-[12px] border border-danger/40 bg-danger/10 p-3 text-xs font-semibold text-danger">
              Recurring payment retry #{subscription.retryCount} pending — settle the open invoice
              below to restore instant active status.
            </div>
          ) : null}
        </div>
      </div>

      {/* Invoices List */}
      <div className="overflow-hidden rounded-[22px] border border-neutral-200 bg-neutral-0">
        <div className="border-b border-neutral-200 bg-cloud-50 px-6 py-4">
          <h2 className="text-base font-bold text-navy-900">Invoices & Receipts</h2>
          <p className="text-xs text-slate-500">
            Click &ldquo;Pay now&rdquo; on any pending/overdue invoice or open the printable PDF
            view.
          </p>
        </div>

        {/* Mobile Invoice Cards */}
        <div className="divide-y divide-neutral-200 md:hidden">
          {invoices.map((inv) => {
            const payable =
              inv.status === 'pending' || inv.status === 'overdue' || inv.status === 'failed';
            return (
              <div key={inv.id} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-lab text-xs font-bold text-navy-900">{inv.invoiceNumber}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {inv.lineItems[0]?.description ?? inv.type}
                    </p>
                  </div>
                  <Badge
                    variant={
                      inv.status === 'paid'
                        ? 'success'
                        : inv.status === 'pending'
                          ? 'signal'
                          : 'danger'
                    }
                    className="shrink-0 capitalize"
                  >
                    {inv.status}
                  </Badge>
                </div>

                <div className="flex items-center justify-between rounded-[10px] bg-cloud-50 px-3 py-2 text-xs">
                  <span className="font-lab text-slate-500">Due {inv.dueDate}</span>
                  <span className="font-lab text-sm font-extrabold text-navy-900">
                    {formatIDR(inv.totalIdr)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {payable ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      className="flex-1"
                      disabled={busyKey !== null}
                      onClick={() => void handlePayInvoice(inv.id)}
                    >
                      {busyKey === `pay-${inv.id}` ? 'Opening…' : 'Pay now'}
                    </Button>
                  ) : null}
                  <Button asChild size="sm" variant="outline" className={payable ? '' : 'w-full'}>
                    <Link href={`/portal/billing/invoices/${inv.id}`}>
                      <FileText className="h-3.5 w-3.5" />
                      View PDF
                    </Link>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop Invoices Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 font-lab text-xs uppercase text-slate-500">
                <th className="px-6 py-3">Invoice</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Due</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Total (incl. PPN)</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {invoices.map((inv) => {
                const payable =
                  inv.status === 'pending' || inv.status === 'overdue' || inv.status === 'failed';
                return (
                  <tr key={inv.id} className="hover:bg-cloud-50/70">
                    <td className="px-6 py-3.5 font-lab text-xs font-bold text-navy-900">
                      {inv.invoiceNumber}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-navy-900">
                      {inv.lineItems[0]?.description ?? inv.type}
                    </td>
                    <td className="px-4 py-3.5 font-lab text-xs text-slate-500">{inv.dueDate}</td>
                    <td className="px-4 py-3.5">
                      <Badge
                        variant={
                          inv.status === 'paid'
                            ? 'success'
                            : inv.status === 'pending'
                              ? 'signal'
                              : 'danger'
                        }
                        className="capitalize"
                      >
                        {inv.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right font-lab font-bold text-navy-900">
                      {formatIDR(inv.totalIdr)}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {payable ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={busyKey !== null}
                            onClick={() => void handlePayInvoice(inv.id)}
                            data-testid={`pay-invoice-${inv.id}`}
                          >
                            {busyKey === `pay-${inv.id}` ? 'Opening…' : 'Pay now'}
                          </Button>
                        ) : null}
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/portal/billing/invoices/${inv.id}`}>
                            <FileText className="h-3.5 w-3.5" />
                            PDF
                          </Link>
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Upgrade / Downgrade + Proration Preview Modal */}
      <Dialog open={changeModalOpen} onOpenChange={setChangeModalOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Change plan or billing cycle</DialogTitle>
            <DialogDescription>
              Preview mid-cycle proration before confirming your upgrade or cycle switch.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex gap-2">
              {(['monthly', 'yearly'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setTargetCycle(c)}
                  className={`flex-1 rounded-[10px] border py-2 text-xs font-bold capitalize cursor-pointer ${
                    targetCycle === c
                      ? 'border-signal-500 bg-navy-900 text-neutral-0'
                      : 'border-neutral-200 bg-cloud-50 text-navy-900'
                  }`}
                >
                  {c === 'yearly' ? 'Yearly (2 months free)' : 'Monthly'}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              {plans.map((p) => {
                const active = targetPlanId === p.id;
                const price = targetCycle === 'yearly' ? p.yearlyPriceIdr : p.monthlyPriceIdr;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setTargetPlanId(p.id)}
                    className={`flex w-full items-center justify-between rounded-[12px] border p-3.5 text-left cursor-pointer ${
                      active
                        ? 'border-signal-500 bg-signal-100/60'
                        : 'border-neutral-200 bg-neutral-0 hover:bg-cloud-50'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-bold text-navy-900">{p.name}</p>
                      <p className="text-xs text-slate-500">{p.includedMeetingHours} h/mo included</p>
                    </div>
                    <span className="font-lab text-sm font-bold text-navy-900">
                      {formatIDR(price)}/{targetCycle === 'yearly' ? 'yr' : 'mo'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Live Proration Preview Box */}
            <div className="rounded-[14px] border border-neutral-200 bg-cloud-50 p-4 text-xs space-y-1.5">
              <p className="font-lab font-bold uppercase tracking-wider text-steel-600">
                PRORATION PREVIEW ({proration.currentPeriodRemainingDays} OF{' '}
                {proration.totalPeriodDays} DAYS LEFT)
              </p>
              <div className="flex justify-between">
                <span className="text-slate-500">Unused current plan credit</span>
                <span className="font-lab font-semibold text-success">
                  -{formatIDR(proration.unusedCreditIdr)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Prorated new tier cost</span>
                <span className="font-lab font-semibold text-navy-900">
                  {formatIDR(proration.newPlanProratedCostIdr)}
                </span>
              </div>
              {proration.isUpgrade ? (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-500">PPN 11%</span>
                    <span className="font-lab font-semibold">{formatIDR(proration.taxIdr)}</span>
                  </div>
                  <div className="flex justify-between border-t border-neutral-200 pt-2 text-sm font-bold text-navy-900">
                    <span>Due now via Xendit</span>
                    <span className="font-lab">{formatIDR(proration.netDueNowIdr)}</span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between border-t border-neutral-200 pt-2 text-sm font-bold text-success">
                  <span>Credit carried to next renewal</span>
                  <span className="font-lab">{formatIDR(proration.creditCarriedForwardIdr)}</span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setChangeModalOpen(false)}>
                Cancel
              </Button>
              <Button
                disabled={busyKey !== null}
                onClick={() => void handleApplyPlanChange()}
              >
                {busyKey === 'change-plan'
                  ? 'Processing…'
                  : proration.netDueNowIdr > 0
                    ? `Proceed to pay ${formatIDR(proration.netDueNowIdr)}`
                    : 'Confirm plan change'}
                <ArrowUpRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Cancel Subscription with Retention Step */}
      <Dialog open={cancelModalOpen} onOpenChange={setCancelModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-signal-600" />
              Before you cancel your Jakarta address…
            </DialogTitle>
            <DialogDescription>
              Cancelling ends domicile confirmation validity at period close (
              {subscription?.currentPeriodEnd}). Would one of these options fit better?
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() => void handleRetentionChoice('keep_discount')}
              className="flex w-full items-start gap-3 rounded-[14px] border border-signal-500 bg-signal-100/60 p-4 text-left hover:bg-signal-100 cursor-pointer"
            >
              <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-ink" />
              <div>
                <p className="text-sm font-bold text-navy-900">
                  Stay with 20% off your next 2 billing cycles
                </p>
                <p className="text-xs text-slate-500">
                  Keep your current domicile, mail scans, and monthly meeting hours uninterrupted.
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() => void handleRetentionChoice('downgrade_starter')}
              className="w-full rounded-[14px] border border-neutral-200 bg-cloud-50 p-4 text-left hover:bg-mist-100 cursor-pointer"
            >
              <p className="text-sm font-bold text-navy-900">
                Downgrade to Starter Address (Rp 350.000/mo)
              </p>
              <p className="text-xs text-slate-500">
                Preserve your Central Jakarta address and mail alerts at our lowest tier.
              </p>
            </button>

            <div className="flex items-center justify-between border-t border-neutral-200 pt-3">
              <Button variant="ghost" size="sm" onClick={() => setCancelModalOpen(false)}>
                Never mind
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={busyKey !== null}
                onClick={() => void handleRetentionChoice('cancel_end_of_period')}
              >
                Cancel at period end
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

