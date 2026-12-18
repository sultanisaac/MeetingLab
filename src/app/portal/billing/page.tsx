import type { Metadata } from 'next';
import { requireTenant } from '@/server/auth/session';
import { getRepositories } from '@/server/repositories';
import { PortalBillingClient } from '@/components/portal/billing-client';

export const metadata: Metadata = {
  title: 'Billing & Invoices',
};

export const dynamic = 'force-dynamic';

export default async function PortalBillingPage() {
  const [auth, repos] = await Promise.all([
    requireTenant('/portal/billing'),
    getRepositories(),
  ]);

  const [plans, subscription, invoices] = await Promise.all([
    repos.plans.listAll(),
    auth.company ? repos.subscriptions.findByCompanyId(auth.company.id) : Promise.resolve(null),
    auth.company
      ? repos.billing.listInvoicesByCompany(auth.company.id)
      : repos.billing.listInvoicesByUser(auth.user.id),
  ]);

  const currentPlan =
    auth.company?.planId
      ? (plans.find((p) => p.id === auth.company?.planId) ?? null)
      : null;

  return (
    <div className="mx-auto max-w-6xl">
      <PortalBillingClient
        plans={plans}
        currentPlan={currentPlan}
        subscription={subscription}
        invoices={invoices}
      />
    </div>
  );
}

