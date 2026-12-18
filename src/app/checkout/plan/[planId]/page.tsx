import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { BillingCycle } from '@/domain/schemas';
import { getCurrentAuth } from '@/server/auth/session';
import { getAppConfig } from '@/server/config';
import { getRepositories } from '@/server/repositories';
import { DemoBanner } from '@/components/layout/demo-banner';
import { MarketingHeader } from '@/components/layout/marketing-header';
import { MarketingFooter } from '@/components/layout/marketing-footer';
import { PlanCheckoutClient } from '@/components/payments/plan-checkout-client';

export const metadata: Metadata = {
  title: 'Virtual Office Plan Checkout',
};

export const dynamic = 'force-dynamic';

export default async function PlanCheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ planId: string }>;
  searchParams: Promise<{ cycle?: string; payment?: string; location?: string }>;
}) {
  const [{ planId }, query] = await Promise.all([params, searchParams]);
  const [config, repos, auth] = await Promise.all([
    Promise.resolve(getAppConfig()),
    getRepositories(),
    getCurrentAuth(),
  ]);

  const [plan, locations] = await Promise.all([
    repos.plans.findById(planId),
    repos.locations.listAll(),
  ]);
  if (!plan) notFound();

  const initialCycle: BillingCycle = query.cycle === 'yearly' ? 'yearly' : 'monthly';
  const defaultLocationId =
    query.location && locations.some((l) => l.id === query.location)
      ? query.location
      : (auth?.company?.addressLocationId ?? 'loc-kebon-sirih');

  return (
    <div className="flex min-h-screen flex-col">
      <DemoBanner enabled={config.demoMode} />
      <MarketingHeader
        userSummary={auth ? { name: auth.user.name, role: auth.user.role } : null}
      />
      <main className="flex-1 bg-cloud-50">
        <PlanCheckoutClient
          plan={plan}
          initialCycle={initialCycle}
          locations={locations}
          isAuthenticated={Boolean(auth)}
          defaultCompanyName={auth?.company?.name ?? ''}
          defaultNpwp={auth?.company?.npwp ?? ''}
          defaultLocationId={defaultLocationId}
          paymentFailed={query.payment === 'failed'}
        />
      </main>
      <MarketingFooter />
    </div>
  );
}

