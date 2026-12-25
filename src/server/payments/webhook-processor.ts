import crypto from 'node:crypto';
import { addDaysToDateWib, formatIDR, formatTimeRangeWib, getJakartaNowParts } from '@/domain/format';
import type { BillingCycle, PlanId, Subscription } from '@/domain/schemas';
import type { MeetingLabRepositories } from '@/server/repositories/interfaces';
import type { NormalizedWebhookEvent } from './types';

export interface WebhookProcessResult {
  processed: boolean;
  duplicate: boolean;
  action: string;
}

/**
 * Shared, idempotent webhook processor invoked by POST /api/webhooks/xendit
 * for BOTH `PAYMENT_MODE=mock` (Xendit Test Simulator) and `PAYMENT_MODE=xendit_test`.
 */
export async function processPaymentWebhookEvent(
  repos: MeetingLabRepositories,
  event: NormalizedWebhookEvent,
): Promise<WebhookProcessResult> {
  const claimed = await repos.webhookEvents.claimEventOnce(event.eventId);
  if (!claimed) {
    return { processed: false, duplicate: true, action: 'ignored_duplicate' };
  }

  const nowIso = new Date().toISOString();
  const todayWib = getJakartaNowParts().dateWib;

  // Resolve mock payment session (if triggered via simulator) & invoice
  const mockSession = event.paymentId
    ? await repos.billing.getMockPayment(event.paymentId)
    : null;

  let invoice = event.invoiceId
    ? await repos.billing.findInvoiceById(event.invoiceId)
    : null;

  if (!invoice && mockSession) {
    invoice = await repos.billing.findInvoiceById(mockSession.invoiceId);
  }
  if (!invoice && event.externalId) {
    invoice = await repos.billing.findInvoiceByNumber(event.externalId);
  }

  // 1. INVOICE PAID
  if (event.type === 'invoice.paid') {
    if (mockSession) {
      await repos.billing.updateMockPaymentStatus(mockSession.paymentId, 'paid');
    }

    if (!invoice) {
      return { processed: true, duplicate: false, action: 'invoice_not_found' };
    }

    const updatedInvoice = {
      ...invoice,
      status: 'paid' as const,
      paidAt: nowIso,
      paymentChannel: event.paymentChannel ?? 'QRIS (Xendit Test)',
      externalPaymentId: event.paymentId ?? invoice.externalPaymentId,
    };
    await repos.billing.saveInvoice(updatedInvoice);

    // Booking confirmation path (atomic overlap check + hold release across single OR multi-date bookings)
    if (updatedInvoice.type === 'booking') {
      const booking = await repos.bookings.findById(updatedInvoice.referenceId);
      if (booking) {
        const userBookings = await repos.bookings.listByUser(booking.userId);
        const linkedBookingsMap = new Map([[booking.id, booking]]);
        for (const sibling of userBookings) {
          if (sibling.invoiceId === updatedInvoice.id) {
            linkedBookingsMap.set(sibling.id, sibling);
          }
        }
        const linkedBookings = [...linkedBookingsMap.values()].sort((a, b) =>
          a.dateWib !== b.dateWib
            ? a.dateWib.localeCompare(b.dateWib)
            : a.startMinute - b.startMinute,
        );

        const confirmedList = [];
        for (let i = 0; i < linkedBookings.length; i += 1) {
          const item = linkedBookings[i];
          const hasLaterWithSameHold = linkedBookings
            .slice(i + 1)
            .some((later) => later.holdId && later.holdId === item.holdId);
          const confirmResult = await repos.bookings.confirmAtomically({
            booking: { ...item, invoiceId: updatedInvoice.id },
            holdId: hasLaterWithSameHold ? null : item.holdId,
          });
          if (confirmResult.confirmed && confirmResult.booking) {
            confirmedList.push(confirmResult.booking);
          }
        }

        const room = await repos.rooms.findById(booking.roomId);
        const location = await repos.locations.findById(booking.locationId);

        if (confirmedList.length > 0) {
          const scheduleSummary = confirmedList
            .map((b) => `${b.dateWib} ${formatTimeRangeWib(b.startMinute, b.endMinute)}`)
            .join(', ');

          await repos.notifications.add({
            id: `notif-${crypto.randomUUID().slice(0, 8)}`,
            userId: booking.userId,
            type: 'booking',
            title: `Booking confirmed: ${room?.name ?? booking.roomId}`,
            body: `${scheduleSummary} (${updatedInvoice.invoiceNumber})`,
            href: '/portal/bookings',
            read: false,
            createdAt: nowIso,
          });

          await repos.outbox.push({
            id: `email-${crypto.randomUUID().slice(0, 8)}`,
            to: booking.bookerEmail,
            subject: `[MeetingLab Booking] Confirmed — ${room?.name ?? 'Meeting Room'} (${booking.bookingCode})`,
            template: 'booking_confirmation',
            previewText: `Paid ${formatIDR(updatedInvoice.totalIdr)} via ${updatedInvoice.paymentChannel}.`,
            bodyLines: [
              `Hi ${booking.bookerName},`,
              `Your payment of ${formatIDR(updatedInvoice.totalIdr)} via ${updatedInvoice.paymentChannel} succeeded.`,
              `Room: ${room?.name ?? booking.roomId} (${room?.code ?? ''}) at ${location?.name ?? 'Central Jakarta'}`,
              `Schedule: ${scheduleSummary}`,
              `Invoice: ${updatedInvoice.invoiceNumber}`,
            ],
            ctaLabel: 'View Booking Confirmation',
            ctaHref: `/book/success/${booking.id}`,
            metadata: {
              bookingCode: booking.bookingCode,
              invoiceNumber: updatedInvoice.invoiceNumber,
            },
            createdAt: nowIso,
          });
        }
      }
      return { processed: true, duplicate: false, action: 'booking_confirmed' };
    }

    // Subscription activation or plan upgrade path
    if (updatedInvoice.type === 'subscription' || updatedInvoice.type === 'plan_upgrade') {
      const companyId = updatedInvoice.companyId;
      if (companyId) {
        const company = await repos.companies.findById(companyId);
        const rawPlanId = (mockSession?.planId ??
          (event.raw.plan_id as PlanId | undefined) ??
          'business') as PlanId;
        const rawCycle = (mockSession?.billingCycle ??
          (event.raw.billing_cycle as BillingCycle | undefined) ??
          'monthly') as BillingCycle;
        const existingSub = await repos.subscriptions.findByCompanyId(companyId);
        const periodEnd = addDaysToDateWib(todayWib, rawCycle === 'yearly' ? 365 : 30);

        const sub: Subscription = {
          id: existingSub?.id ?? `sub-${companyId}`,
          companyId,
          planId: rawPlanId,
          cycle: rawCycle,
          status: 'active',
          currentPeriodStart: todayWib,
          currentPeriodEnd: periodEnd,
          nextBillingDate: periodEnd,
          paymentMethodSummary: `${updatedInvoice.paymentChannel} · Auto-renew`,
          externalPlanId: existingSub?.externalPlanId ?? `xnd_sub_${companyId}`,
          retryCount: 0,
          cancelAtPeriodEnd: false,
          createdAt: existingSub?.createdAt ?? nowIso,
          updatedAt: nowIso,
        };
        await repos.subscriptions.save(sub);

        if (company) {
          await repos.companies.save({
            ...company,
            planId: rawPlanId,
            subscriptionId: sub.id,
            status: 'active',
          });
        }

        const plan = await repos.plans.findById(rawPlanId);

        await repos.notifications.add({
          id: `notif-${crypto.randomUUID().slice(0, 8)}`,
          userId: updatedInvoice.userId,
          type: 'billing',
          title: `${plan?.name ?? rawPlanId} plan activated`,
          body: `Paid ${formatIDR(updatedInvoice.totalIdr)} (${rawCycle}). Next renewal ${periodEnd}.`,
          href: '/portal/billing',
          read: false,
          createdAt: nowIso,
        });

        await repos.outbox.push({
          id: `email-${crypto.randomUUID().slice(0, 8)}`,
          to: updatedInvoice.billedToEmail,
          subject: `[MeetingLab] ${plan?.name ?? 'Virtual Office'} Subscription Active — ${updatedInvoice.invoiceNumber}`,
          template: 'subscription_activated',
          previewText: `Payment receipt for ${formatIDR(updatedInvoice.totalIdr)} (${rawCycle} cycle).`,
          bodyLines: [
            `Welcome to MeetingLab, ${updatedInvoice.billedToName}!`,
            `Your ${plan?.name ?? rawPlanId} (${rawCycle}) subscription is now active.`,
            `Amount paid: ${formatIDR(updatedInvoice.totalIdr)} via ${updatedInvoice.paymentChannel}.`,
            `Next renewal date: ${periodEnd}.`,
          ],
          ctaLabel: 'Open Tenant Portal',
          ctaHref: '/portal?onboarding=1',
          metadata: { invoiceNumber: updatedInvoice.invoiceNumber, planId: rawPlanId },
          createdAt: nowIso,
        });
      }
      return { processed: true, duplicate: false, action: 'subscription_activated' };
    }

    // Standard pending/overdue invoice settlement (renewal / overage / forwarding)
    if (updatedInvoice.companyId) {
      const sub = await repos.subscriptions.findByCompanyId(updatedInvoice.companyId);
      const company = await repos.companies.findById(updatedInvoice.companyId);
      if (sub && (sub.status === 'past_due' || sub.status === 'retrying')) {
        await repos.subscriptions.save({
          ...sub,
          status: 'active',
          retryCount: 0,
          updatedAt: nowIso,
        });
      }
      if (company && company.status === 'past_due') {
        await repos.companies.save({ ...company, status: 'active' });
      }
    }

    await repos.notifications.add({
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      userId: updatedInvoice.userId,
      type: 'billing',
      title: `Payment received for ${updatedInvoice.invoiceNumber}`,
      body: `${formatIDR(updatedInvoice.totalIdr)} settled via ${updatedInvoice.paymentChannel}.`,
      href: '/portal/billing',
      read: false,
      createdAt: nowIso,
    });

    await repos.outbox.push({
      id: `email-${crypto.randomUUID().slice(0, 8)}`,
      to: updatedInvoice.billedToEmail,
      subject: `[MeetingLab Receipt] Invoice ${updatedInvoice.invoiceNumber} Paid`,
      template: 'payment_receipt',
      previewText: `Thank you! ${formatIDR(updatedInvoice.totalIdr)} received via ${updatedInvoice.paymentChannel}.`,
      bodyLines: [
        `Hi ${updatedInvoice.billedToName},`,
        `We received your payment of ${formatIDR(updatedInvoice.totalIdr)} for invoice ${updatedInvoice.invoiceNumber}.`,
        `Channel: ${updatedInvoice.paymentChannel}`,
      ],
      ctaLabel: 'Download Receipt',
      ctaHref: `/portal/billing/invoices/${updatedInvoice.id}`,
      metadata: { invoiceNumber: updatedInvoice.invoiceNumber },
      createdAt: nowIso,
    });

    return { processed: true, duplicate: false, action: 'invoice_paid' };
  }

  // 2. INVOICE FAILED OR EXPIRED
  if (event.type === 'invoice.failed' || event.type === 'invoice.expired') {
    const targetStatus = event.type === 'invoice.expired' ? 'expired' : 'failed';
    if (mockSession) {
      await repos.billing.updateMockPaymentStatus(mockSession.paymentId, targetStatus);
    }

    if (invoice) {
      await repos.billing.saveInvoice({
        ...invoice,
        status: targetStatus,
      });

      if (invoice.type === 'booking') {
        const booking = await repos.bookings.findById(invoice.referenceId);
        if (booking) {
          const userBookings = await repos.bookings.listByUser(booking.userId);
          const linked = new Map([[booking.id, booking]]);
          for (const sibling of userBookings) {
            if (sibling.invoiceId === invoice.id) {
              linked.set(sibling.id, sibling);
            }
          }
          const holdIds = new Set<string>();
          for (const b of linked.values()) {
            if (b.holdId) holdIds.add(b.holdId);
          }
          await Promise.all([
            ...[...holdIds].map((id) => repos.holds.releaseHold(id)),
            ...[...linked.values()].map((b) =>
              repos.bookings.save({
                ...b,
                status: 'expired',
                updatedAt: nowIso,
              }),
            ),
          ]);
        }
      }
    }
    return { processed: true, duplicate: false, action: `invoice_${targetStatus}` };
  }

  // 3. RECURRING CYCLE EVENTS
  if (
    event.type === 'recurring.cycle.succeeded' ||
    event.type === 'recurring.cycle.failed' ||
    event.type === 'recurring.cycle.retrying'
  ) {
    const sub = event.subscriptionId
      ? await repos.subscriptions.findById(event.subscriptionId)
      : null;
    if (!sub) {
      return { processed: true, duplicate: false, action: 'subscription_not_found' };
    }

    const company = await repos.companies.findById(sub.companyId);
    const nextEnd = addDaysToDateWib(todayWib, sub.cycle === 'yearly' ? 365 : 30);

    if (event.type === 'recurring.cycle.succeeded') {
      await repos.subscriptions.save({
        ...sub,
        status: 'active',
        currentPeriodStart: todayWib,
        currentPeriodEnd: nextEnd,
        nextBillingDate: nextEnd,
        retryCount: 0,
        updatedAt: nowIso,
      });
      if (company) {
        await repos.companies.save({ ...company, status: 'active' });
      }
      return { processed: true, duplicate: false, action: 'recurring_cycle_succeeded' };
    }

    const nextSubStatus =
      event.type === 'recurring.cycle.retrying' ? 'retrying' : 'past_due';
    await repos.subscriptions.save({
      ...sub,
      status: nextSubStatus,
      retryCount: sub.retryCount + 1,
      updatedAt: nowIso,
    });
    if (company) {
      await repos.companies.save({ ...company, status: 'past_due' });
    }
    return { processed: true, duplicate: false, action: event.type };
  }

  return { processed: true, duplicate: false, action: 'unhandled_event_type' };
}

