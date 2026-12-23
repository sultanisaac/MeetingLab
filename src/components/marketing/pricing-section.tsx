'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { Check, Minus, ArrowRight, Sparkles } from 'lucide-react';
import { formatIDR } from '@/domain/format';
import type { BillingCycle, Plan } from '@/domain/schemas';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { NumberRoll } from '@/components/motion/blueprint-signal';

export function PricingSection({
  plans,
  showComparison = false,
  compact = false,
}: {
  plans: Plan[];
  showComparison?: boolean;
  compact?: boolean;
}) {
  const [cycle, setCycle] = React.useState<BillingCycle>('monthly');

  return (
    <div>
      {/* Monthly / Yearly Toggle with sliding pill */}
      <div className="flex flex-col items-center justify-center gap-3">
        <div
          role="group"
          aria-label="Billing cycle"
          className="relative inline-flex items-center rounded-full border border-neutral-200 bg-mist-100 p-1"
        >
          {(['monthly', 'yearly'] as const).map((option) => {
            const active = cycle === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => setCycle(option)}
                data-testid={`billing-toggle-${option}`}
                aria-pressed={active}
                className={`relative z-10 rounded-full px-5 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                  active ? 'text-neutral-0' : 'text-slate-500 hover:text-navy-900'
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="pricing-cycle-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 -z-10 rounded-full bg-navy-900"
                  />
                ) : null}
                {option === 'monthly' ? 'Monthly' : 'Yearly (2 months free)'}
              </button>
            );
          })}
        </div>
        <p className="font-lab text-xs text-slate-500">
          {cycle === 'yearly'
            ? 'Yearly billing saves 2 full months — billed annually via Xendit.'
            : 'Switch to Yearly anytime to unlock 2 months free. PPN 11% calculated at checkout.'}
        </p>
      </div>

      {/* Plan Cards */}
      <div className="mt-9 grid gap-6 lg:grid-cols-3">
        {plans.map((plan) => {
          const isPopular = plan.id === 'business';
          const displayPrice =
            cycle === 'yearly' ? plan.yearlyPriceIdr : plan.monthlyPriceIdr;
          const perMonthEquivalent =
            cycle === 'yearly' ? Math.round(plan.yearlyPriceIdr / 12) : plan.monthlyPriceIdr;
          const savings = plan.monthlyPriceIdr * 12 - plan.yearlyPriceIdr;

          return (
            <div
              key={plan.id}
              className={`relative flex flex-col justify-between rounded-[24px] bg-neutral-0 p-6 text-navy-900 sm:p-7 ${
                isPopular
                  ? 'border-2 border-signal-500 shadow-[var(--shadow-floating)]'
                  : 'border border-neutral-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xl font-extrabold tracking-tight text-navy-900">{plan.name}</h3>
                  {plan.badge ? (
                    <Badge variant="signal">
                      {isPopular ? <Sparkles className="h-3 w-3" /> : null}
                      {plan.badge}
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  {plan.tagline}
                </p>

                {/* Odometer Price Display */}
                <div className="mt-6 border-y border-neutral-200 py-5">
                  <div className="flex items-baseline gap-1.5">
                    <NumberRoll
                      value={formatIDR(displayPrice)}
                      className="text-3xl font-extrabold tracking-tight text-navy-900"
                    />
                    <span className="font-lab text-xs text-slate-500">
                      /{cycle === 'yearly' ? 'yr' : 'mo'}
                    </span>
                  </div>
                  <p className="mt-1.5 font-lab text-xs text-slate-500">
                    {cycle === 'yearly'
                      ? `≈ ${formatIDR(perMonthEquivalent)}/mo · Save ${formatIDR(savings)}`
                      : `Or ${formatIDR(plan.yearlyPriceIdr)}/yr (2 months free)`}
                  </p>
                </div>

                {/* Key Quota Highlights */}
                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <div
                    className={`rounded-[12px] p-3 ${
                      isPopular ? 'bg-signal-100/70' : 'bg-cloud-50'
                    }`}
                  >
                    <p className="font-lab text-[10px] uppercase tracking-wider text-slate-500">
                      Room Quota
                    </p>
                    <p className="mt-0.5 font-lab text-sm font-bold text-navy-900">
                      {plan.includedMeetingHours} h / mo
                    </p>
                  </div>
                  <div
                    className={`rounded-[12px] p-3 ${
                      isPopular ? 'bg-signal-100/70' : 'bg-cloud-50'
                    }`}
                  >
                    <p className="font-lab text-[10px] uppercase tracking-wider text-slate-500">
                      Mail Scans
                    </p>
                    <p className="mt-0.5 font-lab text-sm font-bold text-navy-900">
                      {plan.includedScans === null ? 'Unlimited' : `${plan.includedScans} / mo`}
                    </p>
                  </div>
                </div>

                {/* Feature Bullets */}
                <ul className="mt-5 space-y-2.5 text-sm">
                  {(compact ? plan.features.slice(0, 4) : plan.features).map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                      <span className="text-navy-900">{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-7">
                <Button
                  asChild
                  variant={isPopular ? 'primary' : 'outline'}
                  size="lg"
                  className="w-full"
                >
                  <Link
                    href={`/checkout/plan/${plan.id}?cycle=${cycle}`}
                    data-testid={`select-plan-${plan.id}`}
                  >
                    Choose {plan.name}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Full Feature Comparison Matrix */}
      {showComparison ? (() => {
        const rows: Array<{ label: string; vals: [string | boolean, string | boolean, string | boolean] }> = [
          {
            label: 'Central Jakarta Business Address',
            vals: ['Menteng / Kebon Sirih / Thamrin', 'Menteng / Kebon Sirih / Thamrin', 'All 3 hubs access'],
          },
          {
            label: 'Included Monthly Meeting Hours',
            vals: ['2 h / mo', '8 h / mo', '20 h / mo'],
          },
          {
            label: 'Member Room Discount (20% off)',
            vals: [true, true, true],
          },
          {
            label: 'Digital Mail Scans',
            vals: ['2 scans / mo', 'Unlimited', 'Unlimited'],
          },
          {
            label: 'Package Handling & GoSend Forwarding',
            vals: [false, true, true],
          },
          {
            label: 'Domicile Letter (Building Confirmation)',
            vals: [false, true, true],
          },
          {
            label: 'Dedicated 021 Phone & Call Answering',
            vals: [false, false, true],
          },
          {
            label: 'PKP-Ready Compliance Documents',
            vals: [false, false, true],
          },
          {
            label: 'Portal Team Seats',
            vals: ['1 seat', '3 seats', '5 seats'],
          },
        ];

        const tierLabels = ['Starter', 'Business', 'Enterprise'];

        return (
          <div className="mt-14 overflow-hidden rounded-[22px] border border-neutral-200 bg-neutral-0">
            <div className="border-b border-neutral-200 bg-cloud-50 px-5 py-4 sm:px-6">
              <h3 className="text-lg font-bold text-navy-900">Full plan comparison matrix</h3>
              <p className="text-xs text-slate-500">
                Every plan includes instant Xendit billing, WIB room booking, and a Tenant Portal login.
              </p>
            </div>

            {/* Mobile Per-Capability Comparison Cards */}
            <div className="divide-y divide-neutral-200 md:hidden">
              {rows.map((row) => (
                <div key={row.label} className="p-4">
                  <p className="text-xs font-bold text-navy-900">{row.label}</p>
                  <div className="mt-2.5 grid grid-cols-3 gap-2">
                    {row.vals.map((val, idx) => (
                      <div
                        key={`${row.label}-m-${idx}`}
                        className={`rounded-[10px] border p-2 text-center ${
                          idx === 1
                            ? 'border-signal-500/60 bg-signal-100/40'
                            : 'border-neutral-200 bg-cloud-50'
                        }`}
                      >
                        <p className="font-lab text-[10px] font-bold uppercase text-slate-500">
                          {tierLabels[idx]}
                        </p>
                        <div className="mt-1 flex min-h-[20px] items-center justify-center">
                          {typeof val === 'boolean' ? (
                            val ? (
                              <Check className="h-4 w-4 text-success" aria-label="Included" />
                            ) : (
                              <Minus className="h-4 w-4 text-neutral-400" aria-label="Not included" />
                            )
                          ) : (
                            <span className="font-lab text-[10px] font-semibold leading-tight text-navy-900">
                              {val}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Full Comparison Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase tracking-wider text-slate-500">
                    <th className="px-6 py-3.5 font-lab">Capability</th>
                    <th className="px-6 py-3.5 font-bold text-navy-900">Starter Address</th>
                    <th className="px-6 py-3.5 font-bold text-navy-900 bg-signal-100/50">
                      Business
                    </th>
                    <th className="px-6 py-3.5 font-bold text-navy-900">Enterprise Lab</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {rows.map((row) => (
                    <tr key={row.label} className="hover:bg-cloud-50/70">
                      <td className="px-6 py-3.5 font-medium text-navy-900">{row.label}</td>
                      {row.vals.map((val, idx) => (
                        <td
                          key={`${row.label}-${idx}`}
                          className={`px-6 py-3.5 ${idx === 1 ? 'bg-signal-100/25' : ''}`}
                        >
                          {typeof val === 'boolean' ? (
                            val ? (
                              <Check className="h-4 w-4 text-success" aria-label="Included" />
                            ) : (
                              <Minus className="h-4 w-4 text-neutral-400" aria-label="Not included" />
                            )
                          ) : (
                            <span className="font-lab text-xs font-semibold text-navy-900">
                              {val}
                            </span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })() : null}
    </div>
  );
}

