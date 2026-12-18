'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check, Building2, UserCheck, Sparkles } from 'lucide-react';
import { formatIDR } from '@/domain/format';
import type { BillingCycle, Location, Plan } from '@/domain/schemas';
import { registerAction } from '@/server/actions/auth';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FieldLabel, Input, SelectNative } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

const INDUSTRIES = [
  'Digital Product & SaaS',
  'Financial Technology',
  'Legal & Corporate Advisory',
  'Consulting & Professional Services',
  'E-Commerce & Retail',
  'Supply Chain & Logistics',
  'Architecture & Creative Studio',
  'Healthcare & Biotech',
  'Clean Energy & ESG',
];

export function RegisterWizardClient({
  plans,
  locations,
  initialPlan,
  initialCycle,
}: {
  plans: Plan[];
  locations: Location[];
  initialPlan: 'guest' | 'starter' | 'business' | 'enterprise';
  initialCycle: BillingCycle;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [phone, setPhone] = React.useState('+62 812 ');
  const [password, setPassword] = React.useState('');

  const [companyName, setCompanyName] = React.useState('');
  const [npwp, setNpwp] = React.useState('');
  const [industry, setIndustry] = React.useState(INDUSTRIES[0]);
  const [addressLocationId, setAddressLocationId] = React.useState(
    locations[1]?.id ?? locations[0]?.id ?? 'loc-kebon-sirih',
  );

  const [selectedPlanId, setSelectedPlanId] = React.useState<
    'guest' | 'starter' | 'business' | 'enterprise'
  >(initialPlan);
  const [billingCycle, setBillingCycle] = React.useState<BillingCycle>(initialCycle);

  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const validateStep1 = () => {
    if (name.trim().length < 2) return 'Enter your full name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Enter a valid work email.';
    if (phone.trim().length < 8) return 'Enter a valid phone number.';
    if (password.length < 8) return 'Password must be at least 8 characters.';
    return null;
  };

  const validateStep2 = () => {
    if (companyName.trim().length < 2) return 'Enter your company or entity name.';
    return null;
  };

  const handleNext = () => {
    const err = step === 1 ? validateStep1() : validateStep2();
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setStep((s) => (s === 1 ? 2 : 3));
  };

  const handleSubmit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await registerAction({
        name,
        email,
        phone,
        password,
        companyName,
        npwp,
        industry,
        addressLocationId,
        selectedPlanId,
        billingCycle,
      });

      if (!res.ok || !res.redirectTo) {
        setError(res.error ?? 'Could not complete registration.');
        return;
      }

      toast({
        title: 'Account created',
        description:
          selectedPlanId === 'guest'
            ? 'Welcome to MeetingLab! Your Guest portal is ready.'
            : 'Proceeding to plan checkout.',
        variant: 'success',
      });
      router.push(res.redirectTo);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Progress Pills */}
      <ol className="flex items-center justify-center gap-2 text-xs font-semibold">
        {[
          { num: 1, label: 'Personal', icon: UserCheck },
          { num: 2, label: 'Company', icon: Building2 },
          { num: 3, label: 'Choose plan', icon: Sparkles },
        ].map((item) => {
          const active = step === item.num;
          const done = step > item.num;
          return (
            <li
              key={item.num}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 ${
                active
                  ? 'border-signal-500 bg-navy-900 text-neutral-0'
                  : done
                    ? 'border-success/40 bg-success/10 text-success'
                    : 'border-neutral-200 bg-neutral-0 text-neutral-500'
              }`}
            >
              <span className="font-lab">{done ? <Check className="h-3.5 w-3.5" /> : item.num}</span>
              <span>{item.label}</span>
            </li>
          );
        })}
      </ol>

      {error ? (
        <p role="alert" className="rounded-[10px] bg-danger/10 px-4 py-3 text-xs font-semibold text-danger">
          {error}
        </p>
      ) : null}

      <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-6 sm:p-7">
        {/* STEP 1: PERSONAL INFO */}
        {step === 1 ? (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-navy-900">1. Personal credentials</h2>
            <div>
              <FieldLabel htmlFor="reg-name">Full name</FieldLabel>
              <Input
                id="reg-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Sinta Wulandari"
              />
            </div>
            <div>
              <FieldLabel htmlFor="reg-email">Work email</FieldLabel>
              <Input
                id="reg-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="sinta@perusahaan.id"
              />
            </div>
            <div>
              <FieldLabel htmlFor="reg-phone">Phone / WhatsApp</FieldLabel>
              <Input
                id="reg-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+62 812 3456 7890"
              />
            </div>
            <div>
              <FieldLabel htmlFor="reg-password">Password (min 8 chars)</FieldLabel>
              <Input
                id="reg-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
              />
            </div>
            <Button
              type="button"
              size="lg"
              className="w-full"
              onClick={handleNext}
              data-testid="register-next-step2"
            >
              Continue to company details
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        ) : null}

        {/* STEP 2: COMPANY INFO */}
        {step === 2 ? (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-navy-900">2. Company information</h2>
            <div>
              <FieldLabel htmlFor="reg-company">Company / PT / CV Name</FieldLabel>
              <Input
                id="reg-company"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="PT Sinyal Karya Nusantara"
              />
            </div>
            <div>
              <FieldLabel htmlFor="reg-npwp">Company NPWP (optional)</FieldLabel>
              <Input
                id="reg-npwp"
                value={npwp}
                onChange={(e) => setNpwp(e.target.value)}
                placeholder="09.412.883.1-021.000"
              />
            </div>
            <div>
              <FieldLabel htmlFor="reg-industry">Industry</FieldLabel>
              <SelectNative
                id="reg-industry"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
              >
                {INDUSTRIES.map((ind) => (
                  <option key={ind} value={ind}>
                    {ind}
                  </option>
                ))}
              </SelectNative>
            </div>
            <div>
              <FieldLabel htmlFor="reg-location">Preferred Central Jakarta hub</FieldLabel>
              <SelectNative
                id="reg-location"
                value={addressLocationId}
                onChange={(e) => setAddressLocationId(e.target.value)}
              >
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name} — {loc.buildingName}
                  </option>
                ))}
              </SelectNative>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => setStep(1)}>
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
              <Button
                type="button"
                size="lg"
                onClick={handleNext}
                data-testid="register-next-step3"
              >
                Choose your plan
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ) : null}

        {/* STEP 3: CHOOSE PLAN OR SKIP AS GUEST */}
        {step === 3 ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-navy-900">3. Select plan or start as Guest</h2>
              <div className="inline-flex rounded-full border border-neutral-200 bg-mist-100 p-0.5 text-xs font-semibold">
                {(['monthly', 'yearly'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setBillingCycle(c)}
                    className={`rounded-full px-3 py-1 capitalize transition-colors cursor-pointer ${
                      billingCycle === c ? 'bg-navy-900 text-neutral-0' : 'text-slate-500'
                    }`}
                  >
                    {c === 'yearly' ? 'Yearly (-2 mo)' : 'Monthly'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {plans.map((plan) => {
                const active = selectedPlanId === plan.id;
                const price =
                  billingCycle === 'yearly' ? plan.yearlyPriceIdr : plan.monthlyPriceIdr;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlanId(plan.id)}
                    data-testid={`register-plan-${plan.id}`}
                    className={`flex w-full items-center justify-between gap-3 rounded-[14px] border p-4 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-signal-500 bg-signal-100/60 ring-1 ring-signal-500'
                        : 'border-neutral-200 bg-cloud-50 hover:bg-mist-100'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-navy-900">{plan.name}</span>
                        {plan.badge ? <Badge variant="signal">{plan.badge}</Badge> : null}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {plan.includedMeetingHours} h rooms/mo ·{' '}
                        {plan.includedScans === null ? 'Unlimited scans' : `${plan.includedScans} scans/mo`}
                      </p>
                    </div>
                    <span className="shrink-0 font-lab text-sm font-extrabold text-navy-900">
                      {formatIDR(price)}/{billingCycle === 'yearly' ? 'yr' : 'mo'}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setSelectedPlanId('guest')}
                data-testid="register-plan-guest"
                className={`flex w-full items-center justify-between gap-3 rounded-[14px] border border-dashed p-4 text-left transition-colors cursor-pointer ${
                  selectedPlanId === 'guest'
                    ? 'border-navy-900 bg-mist-100'
                    : 'border-neutral-300 bg-neutral-0 hover:bg-cloud-50'
                }`}
              >
                <div>
                  <span className="text-sm font-bold text-navy-900">
                    Skip for now — Pay-per-booking Guest account
                  </span>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Book hourly rooms anytime and upgrade to a Virtual Office plan later.
                  </p>
                </div>
                <span className="shrink-0 font-lab text-xs font-bold text-slate-500">Rp 0</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => setStep(2)}>
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
              <Button
                type="button"
                size="lg"
                disabled={submitting}
                onClick={() => void handleSubmit()}
                data-testid="register-submit"
              >
                {submitting
                  ? 'Creating account…'
                  : selectedPlanId === 'guest'
                    ? 'Create Guest account'
                    : 'Create account & go to checkout'}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      <p className="text-center text-xs text-slate-500">
        Already registered?{' '}
        <Link href="/login" className="font-bold text-steel-600 hover:text-navy-900">
          Sign in here
        </Link>
      </p>
    </div>
  );
}

