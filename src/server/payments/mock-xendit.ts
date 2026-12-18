import crypto from 'node:crypto';
import type { MockPaymentSession } from '@/domain/schemas';
import { getAppConfig } from '@/server/config';
import { getRepositories } from '@/server/repositories';
import type {
  CreateCheckoutInput,
  CreateCheckoutResult,
  CreateSubscriptionInput,
  CreateSubscriptionResult,
  NormalizedWebhookEvent,
  PaymentProvider,
} from './types';

export function timingSafeCompareToken(provided: string | null, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) {
    crypto.timingSafeEqual(b, b);
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

export function parseStandardXenditWebhook(payload: unknown): NormalizedWebhookEvent {
  const obj = (payload && typeof payload === 'object' ? payload : {}) as Record<string, unknown>;
  const data =
    obj.data && typeof obj.data === 'object'
      ? (obj.data as Record<string, unknown>)
      : obj;

  const eventName = String(obj.event ?? '').toLowerCase();
  const statusUpper = String(obj.status ?? data.status ?? '').toUpperCase();

  let type: NormalizedWebhookEvent['type'] = 'unknown';
  if (eventName === 'invoice.paid' || statusUpper === 'PAID' || statusUpper === 'SETTLED') {
    type = 'invoice.paid';
  } else if (eventName === 'invoice.expired' || statusUpper === 'EXPIRED') {
    type = 'invoice.expired';
  } else if (eventName === 'invoice.failed' || statusUpper === 'FAILED') {
    type = 'invoice.failed';
  } else if (eventName === 'recurring.cycle.succeeded') {
    type = 'recurring.cycle.succeeded';
  } else if (eventName === 'recurring.cycle.failed') {
    type = 'recurring.cycle.failed';
  } else if (eventName === 'recurring.cycle.retrying') {
    type = 'recurring.cycle.retrying';
  }

  const externalId =
    typeof obj.external_id === 'string'
      ? obj.external_id
      : typeof data.reference_id === 'string'
        ? data.reference_id
        : undefined;

  const paymentId =
    typeof obj.payment_id === 'string'
      ? obj.payment_id
      : typeof obj.id === 'string'
        ? obj.id
        : typeof data.id === 'string'
          ? data.id
          : undefined;

  const eventId =
    typeof obj.event_id === 'string'
      ? obj.event_id
      : `${type}:${paymentId ?? externalId ?? crypto.randomUUID()}`;

  return {
    eventId,
    type,
    externalId,
    paymentId,
    invoiceId: typeof obj.invoice_id === 'string' ? obj.invoice_id : undefined,
    subscriptionId:
      typeof obj.subscription_id === 'string'
        ? obj.subscription_id
        : typeof data.plan_id === 'string'
          ? data.plan_id
          : undefined,
    amountIdr:
      typeof obj.amount === 'number'
        ? obj.amount
        : typeof data.amount === 'number'
          ? data.amount
          : undefined,
    paymentChannel:
      typeof obj.payment_channel === 'string'
        ? obj.payment_channel
        : typeof obj.payment_method === 'string'
          ? obj.payment_method
          : undefined,
    failureReason:
      typeof obj.failure_reason === 'string'
        ? obj.failure_reason
        : typeof data.failure_code === 'string'
          ? data.failure_code
          : undefined,
    raw: obj,
  };
}

export class MockXenditProvider implements PaymentProvider {
  readonly mode = 'mock' as const;

  async createCheckout(input: CreateCheckoutInput): Promise<CreateCheckoutResult> {
    const repos = await getRepositories();
    const paymentId = `mockpay_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
    const now = Date.now();
    const ttlSeconds = 1800; // 30 minutes simulator window
    const expiresAt = new Date(now + ttlSeconds * 1000).toISOString();

    const session: MockPaymentSession = {
      paymentId,
      externalId: input.externalId,
      invoiceId: input.invoiceId,
      invoiceNumber: input.invoiceNumber,
      kind: input.kind,
      referenceId: input.referenceId,
      planId: input.planId,
      billingCycle: input.billingCycle,
      amountIdr: input.amountIdr,
      payerEmail: input.payerEmail,
      payerName: input.payerName,
      description: input.description,
      successRedirectUrl: input.successRedirectUrl,
      failureRedirectUrl: input.failureRedirectUrl,
      status: 'pending',
      expiresAt,
      createdAt: new Date(now).toISOString(),
    };

    await repos.billing.saveMockPayment(session, ttlSeconds);

    return {
      paymentId,
      checkoutUrl: `/pay/mock/${paymentId}`,
      provider: 'mock',
      expiresAt,
    };
  }

  async createSubscription(input: CreateSubscriptionInput): Promise<CreateSubscriptionResult> {
    return {
      externalPlanId: `mock_repl_${input.companyId}_${crypto.randomBytes(4).toString('hex')}`,
      status: 'active',
      provider: 'mock',
    };
  }

  async cancelSubscription(_externalPlanId: string): Promise<{ cancelled: boolean }> {
    return { cancelled: true };
  }

  verifyWebhook(callbackTokenHeader: string | null): boolean {
    const { xenditCallbackToken } = getAppConfig();
    return timingSafeCompareToken(callbackTokenHeader, xenditCallbackToken);
  }

  parseWebhook(payload: unknown): NormalizedWebhookEvent {
    return parseStandardXenditWebhook(payload);
  }
}

