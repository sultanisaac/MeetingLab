import { describe, expect, it } from 'vitest';
import { createMemoryRepositories } from '@/server/repositories/store-memory';
import {
  parseStandardXenditWebhook,
  timingSafeCompareToken,
} from '@/server/payments/mock-xendit';
import { processPaymentWebhookEvent } from '@/server/payments/webhook-processor';
import { resetAndSeedStore } from '@/server/seed/reset';

describe('Xendit Webhook Verification & Idempotency', () => {
  it('validates x-callback-token using timing-safe comparison', () => {
    expect(timingSafeCompareToken('secret-token-123', 'secret-token-123')).toBe(true);
    expect(timingSafeCompareToken('secret-token-124', 'secret-token-123')).toBe(false);
    expect(timingSafeCompareToken('short', 'secret-token-123')).toBe(false);
    expect(timingSafeCompareToken(null, 'secret-token-123')).toBe(false);
  });

  it('processes invoice.paid once and ignores duplicate webhook deliveries idempotently', async () => {
    const repos = createMemoryRepositories(true);
    await resetAndSeedStore(repos);

    const pendingInvoice = await repos.billing.findInvoiceById('inv-demo-pending');
    expect(pendingInvoice?.status).toBe('pending');

    const payload = {
      event_id: 'evt-idempotency-001',
      event: 'invoice.paid',
      status: 'PAID',
      invoice_id: 'inv-demo-pending',
      external_id: pendingInvoice?.invoiceNumber,
      payment_channel: 'QRIS (Xendit Test)',
    };

    const event = parseStandardXenditWebhook(payload);
    const first = await processPaymentWebhookEvent(repos, event);
    expect(first.processed).toBe(true);
    expect(first.duplicate).toBe(false);

    const updated = await repos.billing.findInvoiceById('inv-demo-pending');
    expect(updated?.status).toBe('paid');

    // Replay exact same event_id -> must be rejected as duplicate without double-notifying
    const notifCountAfterFirst = (await repos.notifications.listByUser('user-tenant-demo')).length;
    const second = await processPaymentWebhookEvent(repos, event);
    expect(second.processed).toBe(false);
    expect(second.duplicate).toBe(true);
    const notifCountAfterSecond = (await repos.notifications.listByUser('user-tenant-demo')).length;
    expect(notifCountAfterSecond).toBe(notifCountAfterFirst);
  });
});

