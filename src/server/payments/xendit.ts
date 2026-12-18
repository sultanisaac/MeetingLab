import { getAppConfig } from '@/server/config';
import {
  parseStandardXenditWebhook,
  timingSafeCompareToken,
} from './mock-xendit';
import type {
  CreateCheckoutInput,
  CreateCheckoutResult,
  CreateSubscriptionInput,
  CreateSubscriptionResult,
  NormalizedWebhookEvent,
  PaymentProvider,
} from './types';

const XENDIT_API_BASE = 'https://api.xendit.co';

function getBasicAuthHeader(secretKey: string): string {
  const token = Buffer.from(`${secretKey}:`, 'utf8').toString('base64');
  return `Basic ${token}`;
}

/**
 * Live/Test Xendit REST provider using Xendit Invoices v2 (`POST /v2/invoices`)
 * and Xendit Recurring Plans (`POST /recurring/plans`).
 * Activated automatically when `PAYMENT_MODE=xendit_test` and `XENDIT_SECRET_KEY` is configured.
 */
export class XenditProvider implements PaymentProvider {
  readonly mode = 'xendit_test' as const;

  private getSecretKey(): string {
    const key = getAppConfig().xenditSecretKey;
    if (!key) {
      throw new Error('XENDIT_SECRET_KEY is required when PAYMENT_MODE=xendit_test');
    }
    return key;
  }

  async createCheckout(input: CreateCheckoutInput): Promise<CreateCheckoutResult> {
    const config = getAppConfig();
    const res = await fetch(`${XENDIT_API_BASE}/v2/invoices`, {
      method: 'POST',
      headers: {
        Authorization: getBasicAuthHeader(this.getSecretKey()),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        external_id: input.externalId,
        amount: input.amountIdr,
        payer_email: input.payerEmail,
        description: input.description,
        currency: 'IDR',
        invoice_duration: 1800,
        success_redirect_url: input.successRedirectUrl.startsWith('http')
          ? input.successRedirectUrl
          : `${config.appUrl}${input.successRedirectUrl}`,
        failure_redirect_url: input.failureRedirectUrl.startsWith('http')
          ? input.failureRedirectUrl
          : `${config.appUrl}${input.failureRedirectUrl}`,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Xendit create invoice failed (${res.status}): ${errText}`);
    }

    const body = (await res.json()) as {
      id: string;
      invoice_url: string;
      expiry_date: string;
    };

    return {
      paymentId: body.id,
      checkoutUrl: body.invoice_url,
      provider: 'xendit_test',
      expiresAt: body.expiry_date,
    };
  }

  async createSubscription(input: CreateSubscriptionInput): Promise<CreateSubscriptionResult> {
    const interval = input.cycle === 'yearly' ? 'YEAR' : 'MONTH';
    const res = await fetch(`${XENDIT_API_BASE}/recurring/plans`, {
      method: 'POST',
      headers: {
        Authorization: getBasicAuthHeader(this.getSecretKey()),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        reference_id: input.externalReferenceId,
        recurring_action: 'PAYMENT',
        currency: 'IDR',
        amount: input.amountIdr,
        schedule: {
          reference_id: `sched_${input.externalReferenceId}`,
          interval,
          interval_count: 1,
          retry_interval: 'DAY',
          retry_interval_count: 3,
          total_retry: 3,
        },
        failed_cycle_action: 'RESUME',
        notification_config: {
          recurring_created: ['EMAIL'],
          recurring_succeeded: ['EMAIL'],
          recurring_failed: ['EMAIL'],
        },
        description: input.description,
      }),
    });

    if (!res.ok) {
      // In sandbox environments without pre-tokenized customer payment_method_id,
      // gracefully return a pending recurring reference while invoice payment remains primary.
      return {
        externalPlanId: `xnd_repl_pending_${input.externalReferenceId}`,
        status: 'pending',
        provider: 'xendit_test',
      };
    }

    const body = (await res.json()) as { id: string };
    return {
      externalPlanId: body.id,
      status: 'active',
      provider: 'xendit_test',
    };
  }

  async cancelSubscription(externalPlanId: string): Promise<{ cancelled: boolean }> {
    if (externalPlanId.startsWith('xnd_repl_pending_')) {
      return { cancelled: true };
    }
    const res = await fetch(
      `${XENDIT_API_BASE}/recurring/plans/${encodeURIComponent(externalPlanId)}/deactivate`,
      {
        method: 'POST',
        headers: {
          Authorization: getBasicAuthHeader(this.getSecretKey()),
          'Content-Type': 'application/json',
        },
      },
    );
    return { cancelled: res.ok };
  }

  verifyWebhook(callbackTokenHeader: string | null): boolean {
    const { xenditCallbackToken } = getAppConfig();
    return timingSafeCompareToken(callbackTokenHeader, xenditCallbackToken);
  }

  parseWebhook(payload: unknown): NormalizedWebhookEvent {
    return parseStandardXenditWebhook(payload);
  }
}

