'use server';

import crypto from 'node:crypto';
import { z } from 'zod';
import { buildInvoiceNumber, getJakartaNowParts } from '@/domain/format';
import { calculatePlanCheckoutPrice } from '@/domain/pricing';
import { billingCycleSchema, planIdSchema, type Invoice } from '@/domain/schemas';
import { getCurrentAuth } from '@/server/auth/session';
import { getPaymentProvider } from '@/server/payments';
import { getRepositories } from '@/server/repositories';

const startPlanCheckoutSchema = z.object({
  planId: planIdSchema,
  cycle: billingCycleSchema,
  companyName: z.string().min(2, 'Enter your company name.'),
  npwp: z.string().optional().default(''),
  addressLocationId: z.string().min(1),
});

export interface StartPlanCheckoutResult {
  ok: boolean;
  error?: string;
  checkoutUrl?: string;
}

export async function startPlanCheckoutAction(
  rawInput: unknown,
): Promise<StartPlanCheckoutResult> {
  const parsed = startPlanCheckoutSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid plan checkout details.',
    };
  }

  const auth = await getCurrentAuth();
  if (!auth) {
    return { ok: false, error: 'Please sign in or create an account first.' };
  }

  const repos = await getRepositories();
  const plan = await repos.plans.findById(parsed.data.planId);
  if (!plan) {
    return { ok: false, error: 'Selected plan not found.' };
  }

  // Ensure the user has a company record and update latest company info
  let company = auth.company;
  const nowIso = new Date().toISOString();
  if (!company) {
    company = {
      id: `comp-${crypto.randomUUID().slice(0, 8)}`,
      name: parsed.data.companyName.trim(),
      npwp: parsed.data.npwp?.trim() ?? '',
      industry: 'Technology & Services',
      addressLocationId: parsed.data.addressLocationId,
      planId: null,
      subscriptionId: null,
      status: 'guest',
      domicileNumber: `ML-DOM-JP-2026-${Math.floor(1000 + Math.random() * 8999)}`,
      createdAt: nowIso,
    };
    await repos.companies.save(company);
    await repos.users.save({ ...auth.user, companyId: company.id });
  } else {
    company = {
      ...company,
      name: parsed.data.companyName.trim(),
      npwp: parsed.data.npwp?.trim() ?? company.npwp,
      addressLocationId: parsed.data.addressLocationId,
    };
    await repos.companies.save(company);
  }

  const pricing = calculatePlanCheckoutPrice({
    planId: plan.id,
    monthlyPriceIdr: plan.monthlyPriceIdr,
    yearlyPriceIdr: plan.yearlyPriceIdr,
    cycle: parsed.data.cycle,
  });

  const invSeq = await repos.billing.nextInvoiceSequence();
  const invoiceNumber = buildInvoiceNumber(invSeq);
  const invoiceId = `inv-${crypto.randomUUID().slice(0, 10)}`;
  const todayWib = getJakartaNowParts().dateWib;

  const invoice: Invoice = {
    id: invoiceId,
    invoiceNumber,
    companyId: company.id,
    userId: auth.user.id,
    billedToName: company.name,
    billedToEmail: auth.user.email,
    type: 'subscription',
    referenceId: `sub-${company.id}`,
    lineItems: [
      {
        description: `${plan.name} Virtual Office — ${
          parsed.data.cycle === 'yearly' ? 'Annual Plan (2 months free)' : 'Monthly Plan'
        }`,
        quantity: 1,
        unitPriceIdr: pricing.baseSubtotalIdr,
        amountIdr: pricing.baseSubtotalIdr,
      },
    ],
    subtotalIdr: pricing.baseSubtotalIdr,
    taxIdr: pricing.taxIdr,
    totalIdr: pricing.totalIdr,
    status: 'pending',
    dueDate: todayWib,
    paidAt: null,
    paymentChannel: null,
    externalPaymentId: null,
    createdAt: nowIso,
  };

  await repos.billing.saveInvoice(invoice);

  const provider = getPaymentProvider();
  await provider.createSubscription({
    companyId: company.id,
    planId: plan.id,
    cycle: parsed.data.cycle,
    amountIdr: pricing.totalIdr,
    payerEmail: auth.user.email,
    payerName: company.name,
    description: `${plan.name} (${parsed.data.cycle})`,
    externalReferenceId: `sub-${company.id}-${invSeq}`,
  });

  const checkout = await provider.createCheckout({
    invoiceId,
    invoiceNumber,
    externalId: invoiceNumber,
    kind: 'subscription',
    referenceId: company.id,
    planId: plan.id,
    billingCycle: parsed.data.cycle,
    amountIdr: pricing.totalIdr,
    payerEmail: auth.user.email,
    payerName: company.name,
    description: `${plan.name} Virtual Office (${parsed.data.cycle}) — ${company.name}`,
    successRedirectUrl: `/portal?onboarding=1&plan=${plan.id}`,
    failureRedirectUrl: `/checkout/plan/${plan.id}?cycle=${parsed.data.cycle}&payment=failed`,
  });

  await repos.billing.saveInvoice({
    ...invoice,
    externalPaymentId: checkout.paymentId,
  });

  return { ok: true, checkoutUrl: checkout.checkoutUrl };
}

