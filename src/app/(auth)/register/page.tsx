import type { Metadata } from 'next';
import Link from 'next/link';
import type { BillingCycle } from '@/domain/schemas';
import { getAppConfig } from '@/server/config';
import { getRepositories } from '@/server/repositories';
import { DemoBanner } from '@/components/layout/demo-banner';
import { BrandLogo } from '@/components/layout/brand-logo';
import { RegisterWizardClient } from '@/components/auth/register-wizard-client';

export const metadata: Metadata = {
  title: 'Create Account',
  description: 'Register your Indonesian company with MeetingLab and select a Central Jakarta Virtual Office tier.',
};

export const dynamic = 'force-dynamic';

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; cycle?: string }>;
}) {
  const query = await searchParams;
  const [config, repos] = await Promise.all([
    Promise.resolve(getAppConfig()),
    getRepositories(),
  ]);
  const [plans, locations] = await Promise.all([
    repos.plans.listAll(),
    repos.locations.listAll(),
  ]);

  const validPlans = ['guest', 'starter', 'business', 'enterprise'] as const;
  const initialPlan = validPlans.includes(query.plan as (typeof validPlans)[number])
    ? (query.plan as (typeof validPlans)[number])
    : 'business';
  const initialCycle: BillingCycle = query.cycle === 'yearly' ? 'yearly' : 'monthly';

  return (
    <div className="flex min-h-screen flex-col bg-cloud-50">
      <DemoBanner enabled={config.demoMode} />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-10">
        <div className="mb-6 text-center">
          <Link href="/" className="inline-block">
            <BrandLogo dark={false} />
          </Link>
          <h1 className="mt-4 text-h2 text-navy-900">Set up your company on MeetingLab</h1>
          <p className="mt-1 text-sm text-slate-500">
            Personal credentials → company details → Virtual Office plan or Guest booking.
          </p>
        </div>

        <RegisterWizardClient
          plans={plans}
          locations={locations}
          initialPlan={initialPlan}
          initialCycle={initialCycle}
        />
      </main>
    </div>
  );
}

