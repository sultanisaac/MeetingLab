'use server';

import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { POST as xenditWebhookPost } from '@/app/api/webhooks/xendit/route';
import { getAppConfig } from '@/server/config';
import { getRepositories } from '@/server/repositories';

export interface SimulatePaymentResult {
  ok: boolean;
  error?: string;
  redirectUrl?: string;
}

/**
 * Triggers the EXACT same /api/webhooks/xendit POST handler used by live Xendit,
 * with a verified x-callback-token header, so mock and xendit_test share one code path.
 */
export async function simulateMockXenditPaymentAction(params: {
  paymentId: string;
  outcome: 'paid' | 'failed' | 'expired';
  paymentChannel: string;
}): Promise<SimulatePaymentResult> {
  const repos = await getRepositories();
  const session = await repos.billing.getMockPayment(params.paymentId);
  if (!session) {
    return { ok: false, error: 'Payment session not found or already expired.' };
  }

  const config = getAppConfig();
  const eventMap = {
    paid: { event: 'invoice.paid', status: 'PAID' },
    failed: { event: 'invoice.failed', status: 'FAILED' },
    expired: { event: 'invoice.expired', status: 'EXPIRED' },
  } as const;

  const chosen = eventMap[params.outcome];
  const payload = {
    event_id: `mockevt_${params.paymentId}_${params.outcome}_${crypto.randomBytes(4).toString('hex')}`,
    event: chosen.event,
    status: chosen.status,
    id: session.paymentId,
    payment_id: session.paymentId,
    invoice_id: session.invoiceId,
    external_id: session.externalId,
    amount: session.amountIdr,
    payment_channel: params.paymentChannel,
    plan_id: session.planId,
    billing_cycle: session.billingCycle,
    paid_at: params.outcome === 'paid' ? new Date().toISOString() : undefined,
  };

  const webhookReq = new NextRequest(`${config.appUrl}/api/webhooks/xendit`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-callback-token': config.xenditCallbackToken,
    },
    body: JSON.stringify(payload),
  });

  const webhookRes = await xenditWebhookPost(webhookReq);
  if (!webhookRes.ok) {
    const errText = await webhookRes.text();
    return { ok: false, error: `Webhook rejected (${webhookRes.status}): ${errText}` };
  }

  revalidatePath('/portal');
  revalidatePath('/portal/bookings');
  revalidatePath('/portal/billing');
  revalidatePath('/portal/usage');
  revalidatePath('/admin');
  revalidatePath('/admin/revenue');

  return {
    ok: true,
    redirectUrl:
      params.outcome === 'paid' ? session.successRedirectUrl : session.failureRedirectUrl,
  };
}

