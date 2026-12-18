import type { BillingCycle, PlanId } from '@/domain/schemas';

export interface CreateCheckoutInput {
  invoiceId: string;
  invoiceNumber: string;
  externalId: string;
  kind: 'booking' | 'subscription' | 'invoice';
  referenceId: string;
  planId?: PlanId;
  billingCycle?: BillingCycle;
  amountIdr: number;
  payerEmail: string;
  payerName: string;
  description: string;
  successRedirectUrl: string;
  failureRedirectUrl: string;
}

export interface CreateCheckoutResult {
  paymentId: string;
  checkoutUrl: string;
  provider: 'mock' | 'xendit_test';
  expiresAt: string;
}

export interface CreateSubscriptionInput {
  companyId: string;
  planId: PlanId;
  cycle: BillingCycle;
  amountIdr: number;
  payerEmail: string;
  payerName: string;
  description: string;
  externalReferenceId: string;
}

export interface CreateSubscriptionResult {
  externalPlanId: string;
  status: 'active' | 'pending';
  provider: 'mock' | 'xendit_test';
}

export interface NormalizedWebhookEvent {
  eventId: string;
  type:
    | 'invoice.paid'
    | 'invoice.failed'
    | 'invoice.expired'
    | 'recurring.cycle.succeeded'
    | 'recurring.cycle.failed'
    | 'recurring.cycle.retrying'
    | 'unknown';
  externalId?: string;
  paymentId?: string;
  invoiceId?: string;
  subscriptionId?: string;
  amountIdr?: number;
  paymentChannel?: string;
  failureReason?: string;
  raw: Record<string, unknown>;
}

export interface PaymentProvider {
  readonly mode: 'mock' | 'xendit_test';
  createCheckout(input: CreateCheckoutInput): Promise<CreateCheckoutResult>;
  createSubscription(input: CreateSubscriptionInput): Promise<CreateSubscriptionResult>;
  cancelSubscription(externalPlanId: string): Promise<{ cancelled: boolean }>;
  verifyWebhook(callbackTokenHeader: string | null): boolean;
  parseWebhook(payload: unknown): NormalizedWebhookEvent;
}

