'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, ShieldCheck, Building2, AlertTriangle } from 'lucide-react';
import { formatIDR } from '@/domain/format';
import { calculatePlanCheckoutPrice } from '@/domain/pricing';
import type { BillingCycle, Location, Plan } from '@/domain/schemas';
import { startPlanCheckoutAction } from '@/server/actions/subscriptions';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FieldLabel, Input, SelectNative } from '@/components/ui/input';
import { NumberRoll } from '@/components/motion/blueprint-signal';

export function PlanCheckoutClient({
  plan,
  initialCycle,
  locations,
  isAuthenticated,
  defaultCompanyName,
  defaultNpwp,
  defaultLocationId,
  paymentFailed,
}: {
  plan: Plan;
  initialCycle: BillingCycle;
  locations: Location[];
  isAuthenticated: boolean;
  defaultCompanyName: string;
  defaultNpwp: string;
  defaultLocationId: string;
  paymentFailed: boolean;
}) {
  const router = useRouter();
  const [cycle, setCycle] = React.useState<BillingCycle>(initialCycle);
  const [companyName, setCompanyName] = React.useState(defaultCompanyName);
  const [npwp, setNpwp] = React.useState(defaultNpwp);
  const [addressLocationId, setAddressLocationId] = React.useState(defaultLocationId);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(
    paymentFailed ? 'Previous checkout did not settle. You can retry below.' : null,
  );

  const pricing = calculatePlanCheckoutPrice({
    planId: plan.id,
    monthlyPriceIdr: plan.monthlyPriceIdr,
    yearlyPriceIdr: plan.yearlyPriceIdr,
    cycle,
  });

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await startPlanCheckoutAction({
        planId: plan.id,
        cycle,
        companyName,
        npwp,
        addressLocationId,
      });
      if (!res.ok || !res.checkoutUrl) {
        setError(res.error ?? 'Could not start checkout.');
        return;
      }
      router.push(res.checkoutUrl);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mb-8">
        <Badge variant="signal">VIRTUAL OFFICE SUBSCRIPTION CHECKOUT</Badge>
        <h1 className="mt-3 text-h2 text-navy-900">Activate {plan.name}</h1>
        <p className="mt-1 text-sm text-slate-500">
          Confirm your Central Jakarta domicile address, billing cycle, and settle the first period
          with Xendit auto-renewal.
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="mb-6 flex items-center gap-2 rounded-[12px] border border-danger/40 bg-danger/10 px-4 py-3 text-sm font-medium text-danger"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {!isAuthenticated ? (
            <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-6 sm:p-7">
              <h2 className="text-lg font-bold text-navy-900">
                1. Sign in or create your company account first
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Your Virtual Office plan, domicile letters, and monthly meeting room quota attach
                directly to your Tenant Portal login.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Button asChild size="lg" className="sm:flex-1">
                  <Link href={`/register?plan=${plan.id}&cycle=${cycle}`}>
                    Create account & continue
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="sm:flex-1">
                  <Link href={`/login?next=${encodeURIComponent(`/checkout/plan/${plan.id}?cycle=${cycle}`)}`}>
                    Sign in to existing account
                  </Link>
                </Button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => void handleCheckout(e)}
              className="space-y-5 rounded-[22px] border border-neutral-200 bg-neutral-0 p-6 sm:p-7"
            >
              <div>
                <h2 className="text-lg font-bold text-navy-900">1. Billing cycle</h2>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {(['monthly', 'yearly'] as const).map((option) => {
                    const active = cycle === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setCycle(option)}
                        data-testid={`checkout-cycle-${option}`}
                        className={`rounded-[14px] border p-4 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-signal-500 bg-signal-100/70'
                            : 'border-neutral-200 bg-cloud-50 hover:bg-mist-100'
                        }`}
                      >
                        <p className="text-sm font-bold capitalize text-navy-900">{option}</p>
                        <p className="mt-1 font-lab text-xs font-bold text-steel-600">
                          {option === 'yearly'
                            ? `${formatIDR(plan.yearlyPriceIdr)}/yr (2 mos free)`
                            : `${formatIDR(plan.monthlyPriceIdr)}/mo`}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-4 border-t border-neutral-200 pt-5">
                <h2 className="text-lg font-bold text-navy-900">
                  2. Company & Central Jakarta address
                </h2>

                <div>
                  <FieldLabel htmlFor="co-name">Company / Entity Name</FieldLabel>
                  <Input
                    id="co-name"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="PT Nusantara Kreatif Digital"
                  />
                </div>

                <div>
                  <FieldLabel htmlFor="co-npwp">Company NPWP (optional)</FieldLabel>
                  <Input
                    id="co-npwp"
                    value={npwp}
                    onChange={(e) => setNpwp(e.target.value)}
                    placeholder="09.412.883.1-021.000"
                  />
                </div>

                <div>
                  <FieldLabel htmlFor="co-hub">Registered Jakarta Pusat Hub</FieldLabel>
                  <SelectNative
                    id="co-hub"
                    value={addressLocationId}
                    onChange={(e) => setAddressLocationId(e.target.value)}
                  >
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name} — {loc.buildingName} ({loc.district})
                      </option>
                    ))}
                  </SelectNative>
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={submitting}
                className="w-full"
                data-testid="plan-checkout-pay-btn"
              >
                <ShieldCheck className="h-4 w-4" />
                {submitting
                  ? 'Creating Xendit checkout…'
                  : `Pay ${formatIDR(pricing.totalIdr)} & activate subscription`}
              </Button>
            </form>
          )}
        </div>

        {/* Summary Card */}
        <aside className="lg:col-span-5">
          <div className="sticky top-22 rounded-[22px] border border-line-400/50 bg-navy-800 p-6 text-neutral-0 shadow-[var(--shadow-floating)]">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-lab text-xs font-bold uppercase tracking-wider text-signal-500">
                <Building2 className="h-4 w-4" />
                {plan.name}
              </span>
              <Badge variant="signalDark" className="capitalize">
                {cycle}
              </Badge>
            </div>

            <ul className="mt-4 space-y-2 border-b border-line-400/40 pb-5 text-xs text-neutral-200">
              {plan.features.map((feat) => (
                <li key={feat} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-signal-500" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>

            <div className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between text-neutral-300">
                <span>
                  {plan.name} ({cycle})
                </span>
                <NumberRoll
                  value={formatIDR(pricing.baseSubtotalIdr)}
                  className="font-semibold text-neutral-0"
                />
              </div>
              {pricing.yearlySavingsIdr > 0 ? (
                <div className="flex justify-between text-signal-500">
                  <span>Yearly savings (2 months free)</span>
                  <span className="font-lab font-semibold">
                    -{formatIDR(pricing.yearlySavingsIdr)}
                  </span>
                </div>
              ) : null}
              <div className="flex justify-between text-neutral-300">
                <span>PPN 11%</span>
                <NumberRoll
                  value={formatIDR(pricing.taxIdr)}
                  className="font-semibold text-neutral-0"
                />
              </div>
              <div className="flex items-baseline justify-between border-t border-line-400/40 pt-3">
                <span className="text-sm font-bold text-neutral-0">First period total</span>
                <NumberRoll
                  value={formatIDR(pricing.totalIdr)}
                  className="text-2xl font-extrabold text-signal-500"
                />
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

