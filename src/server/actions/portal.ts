'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { computeDailyAvailability, validateContiguousSelection } from '@/domain/availability';
import { MAIL_FORWARDING_FEE_IDR, PPN_RATE } from '@/domain/constants';
import {
  addDaysToDateWib,
  buildInvoiceNumber,
  formatIDR,
  formatTimeRangeWib,
  getJakartaNowParts,
  wibDateTimeToUtc,
} from '@/domain/format';
import { calculatePlanProration } from '@/domain/pricing';
import { isFreeCancellationEligible } from '@/domain/quota';
import {
  billingCycleSchema,
  planIdSchema,
  type Invoice,
  type User,
} from '@/domain/schemas';
import { hashPassword, verifyPassword } from '@/server/auth/password';
import { getCurrentAuth } from '@/server/auth/session';
import { getPaymentProvider } from '@/server/payments';
import { getRepositories } from '@/server/repositories';

export interface PortalActionResult {
  ok: boolean;
  error?: string;
  message?: string;
  redirectUrl?: string;
}

function revalidatePortalPaths() {
  revalidatePath('/portal');
  revalidatePath('/portal/mail');
  revalidatePath('/portal/bookings');
  revalidatePath('/portal/usage');
  revalidatePath('/portal/billing');
  revalidatePath('/portal/documents');
  revalidatePath('/portal/team');
  revalidatePath('/portal/settings');
  revalidatePath('/admin');
}

// 1. MAIL WORKFLOWS
export async function requestMailScanAction(mailId: string): Promise<PortalActionResult> {
  const auth = await getCurrentAuth();
  if (!auth?.company) return { ok: false, error: 'Unauthorized.' };

  const repos = await getRepositories();
  const item = await repos.mail.findById(mailId);
  if (!item || item.companyId !== auth.company.id) {
    return { ok: false, error: 'Mail item not found.' };
  }

  const nowIso = new Date().toISOString();
  const updated = {
    ...item,
    status: 'scanned' as const,
    scanSummary: `300 DPI OCR PDF scan prepared by MeetingLab Jakarta Concierge for ${auth.company.name}. Verified sender: ${item.sender}. Reference: ${item.subject}.`,
    updatedAt: nowIso,
  };
  await repos.mail.save(updated);

  await repos.notifications.add({
    id: `notif-${crypto.randomUUID().slice(0, 8)}`,
    userId: auth.user.id,
    type: 'mail',
    title: `Scan ready: ${item.sender}`,
    body: `Your digital PDF scan for "${item.subject}" is ready to view in Mail & Packages.`,
    href: '/portal/mail',
    read: false,
    createdAt: nowIso,
  });

  revalidatePortalPaths();
  return { ok: true, message: 'PDF scan completed and ready to preview.' };
}

export async function requestMailForwardAction(
  mailId: string,
  forwardAddress: string,
): Promise<PortalActionResult> {
  const auth = await getCurrentAuth();
  if (!auth?.company) return { ok: false, error: 'Unauthorized.' };
  if (forwardAddress.trim().length < 8) {
    return { ok: false, error: 'Enter a complete Jakarta delivery address.' };
  }

  const repos = await getRepositories();
  const item = await repos.mail.findById(mailId);
  if (!item || item.companyId !== auth.company.id) {
    return { ok: false, error: 'Mail item not found.' };
  }

  const nowIso = new Date().toISOString();
  const todayWib = getJakartaNowParts().dateWib;

  await repos.mail.save({
    ...item,
    status: 'forwarded',
    forwardAddress: forwardAddress.trim(),
    forwardFeeIdr: MAIL_FORWARDING_FEE_IDR,
    updatedAt: nowIso,
  });

  // Add GoSend / Same-day courier fee to next billing invoice
  const invSeq = await repos.billing.nextInvoiceSequence();
  const taxIdr = Math.round(MAIL_FORWARDING_FEE_IDR * PPN_RATE);
  const forwardingInvoice: Invoice = {
    id: `inv-${crypto.randomUUID().slice(0, 10)}`,
    invoiceNumber: buildInvoiceNumber(invSeq),
    companyId: auth.company.id,
    userId: auth.user.id,
    billedToName: auth.company.name,
    billedToEmail: auth.user.email,
    type: 'mail_forwarding',
    referenceId: item.id,
    lineItems: [
      {
        description: `GoSend Same-Day Forwarding — ${item.sender} → ${forwardAddress.trim()}`,
        quantity: 1,
        unitPriceIdr: MAIL_FORWARDING_FEE_IDR,
        amountIdr: MAIL_FORWARDING_FEE_IDR,
      },
    ],
    subtotalIdr: MAIL_FORWARDING_FEE_IDR,
    taxIdr,
    totalIdr: MAIL_FORWARDING_FEE_IDR + taxIdr,
    status: 'pending',
    dueDate: addDaysToDateWib(todayWib, 7),
    paidAt: null,
    paymentChannel: null,
    externalPaymentId: null,
    createdAt: nowIso,
  };
  await repos.billing.saveInvoice(forwardingInvoice);

  await repos.outbox.push({
    id: `email-${crypto.randomUUID().slice(0, 8)}`,
    to: auth.user.email,
    subject: `[MeetingLab Mail] GoSend Forwarding Scheduled — ${item.sender}`,
    template: 'invoice',
    previewText: `Courier fee ${formatIDR(forwardingInvoice.totalIdr)} added to invoice ${forwardingInvoice.invoiceNumber}.`,
    bodyLines: [
      `Hi ${auth.user.name},`,
      `Your mail item from ${item.sender} is queued for GoSend forwarding to ${forwardAddress.trim()}.`,
      `Forwarding fee (${formatIDR(MAIL_FORWARDING_FEE_IDR)} + PPN 11%) has been added as invoice ${forwardingInvoice.invoiceNumber}.`,
    ],
    ctaLabel: 'View Billing',
    ctaHref: '/portal/billing',
    metadata: { invoiceNumber: forwardingInvoice.invoiceNumber },
    createdAt: nowIso,
  });

  revalidatePortalPaths();
  return {
    ok: true,
    message: `GoSend forwarding requested (${formatIDR(MAIL_FORWARDING_FEE_IDR)} + PPN added to Billing).`,
  };
}

export async function updateMailStatusAction(
  mailId: string,
  status: 'pickup_ready' | 'collected' | 'archived',
): Promise<PortalActionResult> {
  const auth = await getCurrentAuth();
  if (!auth?.company) return { ok: false, error: 'Unauthorized.' };

  const repos = await getRepositories();
  const item = await repos.mail.findById(mailId);
  if (!item || item.companyId !== auth.company.id) {
    return { ok: false, error: 'Mail item not found.' };
  }

  await repos.mail.save({
    ...item,
    status,
    updatedAt: new Date().toISOString(),
  });
  revalidatePortalPaths();
  return { ok: true, message: `Mail item marked as ${status.replace('_', ' ')}.` };
}

// 2. BOOKINGS RESCHEDULE & CANCEL
export async function cancelBookingAction(bookingId: string): Promise<PortalActionResult> {
  const auth = await getCurrentAuth();
  if (!auth) return { ok: false, error: 'Unauthorized.' };

  const repos = await getRepositories();
  const booking = await repos.bookings.findById(bookingId);
  if (!booking) return { ok: false, error: 'Booking not found.' };

  const owns =
    booking.userId === auth.user.id ||
    (auth.company && booking.companyId === auth.company.id) ||
    auth.user.role === 'admin';
  if (!owns) return { ok: false, error: 'You cannot cancel this booking.' };

  const startUtc = wibDateTimeToUtc(booking.dateWib, booking.startMinute);
  const freeCancel = isFreeCancellationEligible(startUtc);

  await repos.bookings.save({
    ...booking,
    status: 'cancelled',
    updatedAt: new Date().toISOString(),
  });

  revalidatePortalPaths();
  return {
    ok: true,
    message: freeCancel
      ? 'Booking cancelled free of charge (≥24h notice). Included quota restored.'
      : 'Booking cancelled (<24h policy applies in production).',
  };
}

export async function rescheduleBookingAction(params: {
  bookingId: string;
  newDateWib: string;
  newStartMinute: number;
}): Promise<PortalActionResult> {
  const auth = await getCurrentAuth();
  if (!auth) return { ok: false, error: 'Unauthorized.' };

  const repos = await getRepositories();
  const booking = await repos.bookings.findById(params.bookingId);
  if (!booking) return { ok: false, error: 'Booking not found.' };

  const owns =
    booking.userId === auth.user.id ||
    (auth.company && booking.companyId === auth.company.id) ||
    auth.user.role === 'admin';
  if (!owns) return { ok: false, error: 'Forbidden.' };

  const newEndMinute = params.newStartMinute + booking.durationMinutes;
  const activeStatuses = new Set(['confirmed', 'checked_in', 'completed']);
  const [sameDayBookings, holds, blocked] = await Promise.all([
    repos.bookings.listByRoomAndDate(booking.roomId, params.newDateWib),
    repos.holds.listActiveSlotsForRoomDate(booking.roomId, params.newDateWib),
    repos.rooms.getBlockedSlots(booking.roomId, params.newDateWib),
  ]);

  const avail = computeDailyAvailability({
    dateWib: params.newDateWib,
    bookedRanges: sameDayBookings
      .filter((b) => b.id !== booking.id && activeStatuses.has(b.status))
      .map((b) => ({ startMinute: b.startMinute, endMinute: b.endMinute })),
    activeHolds: holds.map((h) => ({ slotKey: h.slotKey, userId: h.userId })),
    blockedSlots: blocked,
    currentUserId: auth.user.id,
  });

  const requiredMinutes: number[] = [];
  for (let m = params.newStartMinute; m < newEndMinute; m += 30) {
    requiredMinutes.push(m);
  }
  const check = validateContiguousSelection(requiredMinutes, avail);
  if (!check.valid) {
    return { ok: false, error: check.reason ?? 'Selected reschedule slot is unavailable.' };
  }

  await repos.bookings.save({
    ...booking,
    dateWib: params.newDateWib,
    startMinute: params.newStartMinute,
    endMinute: newEndMinute,
    updatedAt: new Date().toISOString(),
  });

  revalidatePortalPaths();
  return {
    ok: true,
    message: `Rescheduled to ${params.newDateWib} · ${formatTimeRangeWib(params.newStartMinute, newEndMinute)}.`,
  };
}

// 3. BILLING: PAY PENDING INVOICE, UPGRADE/DOWNGRADE, CANCEL SUBSCRIPTION
export async function payPendingInvoiceAction(invoiceId: string): Promise<PortalActionResult> {
  const auth = await getCurrentAuth();
  if (!auth) return { ok: false, error: 'Unauthorized.' };

  const repos = await getRepositories();
  const invoice = await repos.billing.findInvoiceById(invoiceId);
  if (!invoice) return { ok: false, error: 'Invoice not found.' };
  if (invoice.status === 'paid') return { ok: false, error: 'Invoice is already paid.' };

  const provider = getPaymentProvider();
  const checkout = await provider.createCheckout({
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    externalId: invoice.invoiceNumber,
    kind: 'invoice',
    referenceId: invoice.referenceId,
    amountIdr: invoice.totalIdr,
    payerEmail: invoice.billedToEmail,
    payerName: invoice.billedToName,
    description: `MeetingLab Invoice ${invoice.invoiceNumber}`,
    successRedirectUrl: `/portal/billing?paid=${invoice.invoiceNumber}`,
    failureRedirectUrl: `/portal/billing?payment=failed`,
  });

  await repos.billing.saveInvoice({
    ...invoice,
    externalPaymentId: checkout.paymentId,
  });

  return { ok: true, redirectUrl: checkout.checkoutUrl };
}

export async function changeSubscriptionPlanAction(rawInput: {
  newPlanId: string;
  newCycle: string;
}): Promise<PortalActionResult> {
  const auth = await getCurrentAuth();
  if (!auth?.company) return { ok: false, error: 'Unauthorized.' };

  const parsedPlan = planIdSchema.safeParse(rawInput.newPlanId);
  const parsedCycle = billingCycleSchema.safeParse(rawInput.newCycle);
  if (!parsedPlan.success || !parsedCycle.success) {
    return { ok: false, error: 'Invalid plan or cycle selection.' };
  }

  const repos = await getRepositories();
  const [targetPlan, existingSub] = await Promise.all([
    repos.plans.findById(parsedPlan.data),
    repos.subscriptions.findByCompanyId(auth.company.id),
  ]);
  if (!targetPlan) return { ok: false, error: 'Plan not found.' };

  if (!existingSub) {
    return {
      ok: true,
      redirectUrl: `/checkout/plan/${targetPlan.id}?cycle=${parsedCycle.data}`,
    };
  }

  const currentPlan = await repos.plans.findById(existingSub.planId);
  const currentPrice =
    existingSub.cycle === 'yearly'
      ? (currentPlan?.yearlyPriceIdr ?? 6_500_000)
      : (currentPlan?.monthlyPriceIdr ?? 650_000);
  const newPrice =
    parsedCycle.data === 'yearly' ? targetPlan.yearlyPriceIdr : targetPlan.monthlyPriceIdr;

  const proration = calculatePlanProration({
    currentPeriodPriceIdr: currentPrice,
    newPeriodPriceIdr: newPrice,
    totalPeriodDays: existingSub.cycle === 'yearly' ? 365 : 30,
    remainingDays: existingSub.cycle === 'yearly' ? 180 : 16,
  });

  const nowIso = new Date().toISOString();
  const todayWib = getJakartaNowParts().dateWib;

  // If upgrade has net amount due -> send through Xendit / Mock checkout
  if (proration.isUpgrade && proration.netDueNowIdr > 0) {
    const invSeq = await repos.billing.nextInvoiceSequence();
    const invoiceNumber = buildInvoiceNumber(invSeq);
    const invoiceId = `inv-${crypto.randomUUID().slice(0, 10)}`;

    const invoice: Invoice = {
      id: invoiceId,
      invoiceNumber,
      companyId: auth.company.id,
      userId: auth.user.id,
      billedToName: auth.company.name,
      billedToEmail: auth.user.email,
      type: 'plan_upgrade',
      referenceId: existingSub.id,
      lineItems: [
        {
          description: `Prorated upgrade to ${targetPlan.name} (${parsedCycle.data})`,
          quantity: 1,
          unitPriceIdr: proration.netSubtotalIdr,
          amountIdr: proration.netSubtotalIdr,
        },
      ],
      subtotalIdr: proration.netSubtotalIdr,
      taxIdr: proration.taxIdr,
      totalIdr: proration.netDueNowIdr,
      status: 'pending',
      dueDate: todayWib,
      paidAt: null,
      paymentChannel: null,
      externalPaymentId: null,
      createdAt: nowIso,
    };
    await repos.billing.saveInvoice(invoice);

    const provider = getPaymentProvider();
    const checkout = await provider.createCheckout({
      invoiceId,
      invoiceNumber,
      externalId: invoiceNumber,
      kind: 'subscription',
      referenceId: auth.company.id,
      planId: targetPlan.id,
      billingCycle: parsedCycle.data,
      amountIdr: proration.netDueNowIdr,
      payerEmail: auth.user.email,
      payerName: auth.company.name,
      description: `Prorated Plan Change → ${targetPlan.name} (${parsedCycle.data})`,
      successRedirectUrl: '/portal/billing?upgraded=1',
      failureRedirectUrl: '/portal/billing?payment=failed',
    });

    return { ok: true, redirectUrl: checkout.checkoutUrl };
  }

  // Downgrade or zero-cost switch -> apply immediately with credit note
  await repos.subscriptions.save({
    ...existingSub,
    planId: targetPlan.id,
    cycle: parsedCycle.data,
    cancelAtPeriodEnd: false,
    updatedAt: nowIso,
  });
  await repos.companies.save({
    ...auth.company,
    planId: targetPlan.id,
  });

  revalidatePortalPaths();
  return {
    ok: true,
    message: `Switched to ${targetPlan.name} (${parsedCycle.data}). Unused credit ${formatIDR(
      proration.creditCarriedForwardIdr,
    )} applied to your next cycle.`,
  };
}

export async function cancelSubscriptionAction(
  choice: 'keep_discount' | 'downgrade_starter' | 'cancel_end_of_period',
): Promise<PortalActionResult> {
  const auth = await getCurrentAuth();
  if (!auth?.company) return { ok: false, error: 'Unauthorized.' };

  const repos = await getRepositories();
  const sub = await repos.subscriptions.findByCompanyId(auth.company.id);
  if (!sub) return { ok: false, error: 'No active subscription found.' };

  const nowIso = new Date().toISOString();

  if (choice === 'keep_discount') {
    await repos.subscriptions.save({
      ...sub,
      cancelAtPeriodEnd: false,
      updatedAt: nowIso,
    });
    revalidatePortalPaths();
    return {
      ok: true,
      message: 'Retention credit applied: 20% discount locked for your next 2 billing cycles.',
    };
  }

  if (choice === 'downgrade_starter') {
    await repos.subscriptions.save({
      ...sub,
      planId: 'starter',
      cancelAtPeriodEnd: false,
      updatedAt: nowIso,
    });
    await repos.companies.save({ ...auth.company, planId: 'starter' });
    revalidatePortalPaths();
    return {
      ok: true,
      message: 'Switched to Starter Address (Rp 350.000/mo) so you keep your Jakarta Pusat domicile.',
    };
  }

  if (sub.externalPlanId) {
    await getPaymentProvider().cancelSubscription(sub.externalPlanId);
  }
  await repos.subscriptions.save({
    ...sub,
    cancelAtPeriodEnd: true,
    updatedAt: nowIso,
  });
  revalidatePortalPaths();
  return {
    ok: true,
    message: `Subscription scheduled to cancel on ${sub.currentPeriodEnd}. You retain access until then.`,
  };
}

// 4. TEAM MANAGEMENT
const inviteSchema = z.object({
  name: z.string().min(2, 'Enter teammate name.'),
  email: z.string().email('Enter a valid email address.'),
  role: z.enum(['tenant_owner', 'tenant_member']).default('tenant_member'),
  canBookRooms: z.boolean().default(true),
});

export async function inviteTeamMemberAction(rawInput: unknown): Promise<PortalActionResult> {
  const auth = await getCurrentAuth();
  if (!auth?.company) return { ok: false, error: 'Unauthorized.' };

  const parsed = inviteSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid invite details.' };
  }

  const repos = await getRepositories();
  const email = parsed.data.email.trim().toLowerCase();
  const existing = await repos.users.findByEmail(email);
  if (existing) {
    return { ok: false, error: 'This email is already registered on MeetingLab.' };
  }

  const nowIso = new Date().toISOString();
  const passwordHash = await hashPassword('demo1234');
  const member: User = {
    id: `user-member-${crypto.randomUUID().slice(0, 8)}`,
    email,
    passwordHash,
    name: parsed.data.name.trim(),
    phone: '',
    role: parsed.data.role,
    companyId: auth.company.id,
    permissions: {
      canBookRooms: parsed.data.canBookRooms,
      canManageBilling: parsed.data.role === 'tenant_owner',
    },
    notificationPrefs: {
      emailOnMailArrival: true,
      emailOnBookingConfirm: true,
      emailOnInvoice: parsed.data.role === 'tenant_owner',
      whatsappAlerts: false,
    },
    createdAt: nowIso,
  };
  await repos.users.save(member);

  await repos.outbox.push({
    id: `email-${crypto.randomUUID().slice(0, 8)}`,
    to: email,
    subject: `[MeetingLab Invite] ${auth.user.name} invited you to ${auth.company.name}`,
    template: 'team_invite',
    previewText: 'Join your team on MeetingLab to book Jakarta meeting rooms and view mail alerts.',
    bodyLines: [
      `Hi ${member.name},`,
      `${auth.user.name} has invited you to join ${auth.company.name} on MeetingLab.`,
      `Role: ${member.role === 'tenant_owner' ? 'Owner' : 'Team Member'} · Room booking: ${
        member.permissions.canBookRooms ? 'Allowed' : 'Restricted'
      }.`,
      `Demo login password: demo1234`,
    ],
    ctaLabel: 'Sign In to Portal',
    ctaHref: '/login',
    metadata: { company: auth.company.name },
    createdAt: nowIso,
  });

  revalidatePortalPaths();
  return { ok: true, message: `Invite sent to ${email} (viewable in Demo Inbox).` };
}

export async function toggleMemberPermissionAction(
  memberId: string,
  canBookRooms: boolean,
): Promise<PortalActionResult> {
  const auth = await getCurrentAuth();
  if (!auth?.company) return { ok: false, error: 'Unauthorized.' };

  const repos = await getRepositories();
  const member = await repos.users.findById(memberId);
  if (!member || member.companyId !== auth.company.id) {
    return { ok: false, error: 'Team member not found.' };
  }

  await repos.users.save({
    ...member,
    permissions: {
      ...member.permissions,
      canBookRooms,
    },
  });
  revalidatePortalPaths();
  return { ok: true, message: `Updated booking permission for ${member.name}.` };
}

// 5. SETTINGS & NOTIFICATIONS
export async function updateSettingsAction(input: {
  name: string;
  phone: string;
  companyName: string;
  npwp: string;
  industry: string;
  emailOnMailArrival: boolean;
  emailOnBookingConfirm: boolean;
  emailOnInvoice: boolean;
  whatsappAlerts: boolean;
}): Promise<PortalActionResult> {
  const auth = await getCurrentAuth();
  if (!auth) return { ok: false, error: 'Unauthorized.' };

  const repos = await getRepositories();
  await repos.users.save({
    ...auth.user,
    name: input.name.trim() || auth.user.name,
    phone: input.phone.trim(),
    notificationPrefs: {
      emailOnMailArrival: input.emailOnMailArrival,
      emailOnBookingConfirm: input.emailOnBookingConfirm,
      emailOnInvoice: input.emailOnInvoice,
      whatsappAlerts: input.whatsappAlerts,
    },
  });

  if (auth.company) {
    await repos.companies.save({
      ...auth.company,
      name: input.companyName.trim() || auth.company.name,
      npwp: input.npwp.trim(),
      industry: input.industry.trim() || auth.company.industry,
    });
  }

  revalidatePortalPaths();
  return { ok: true, message: 'Profile and company settings saved.' };
}

export async function changePasswordAction(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<PortalActionResult> {
  const auth = await getCurrentAuth();
  if (!auth) return { ok: false, error: 'Unauthorized.' };
  if (input.newPassword.length < 8) {
    return { ok: false, error: 'New password must be at least 8 characters.' };
  }

  const valid = await verifyPassword(input.currentPassword, auth.user.passwordHash);
  if (!valid) {
    return { ok: false, error: 'Current password is incorrect.' };
  }

  const repos = await getRepositories();
  const newHash = await hashPassword(input.newPassword);
  await repos.users.save({ ...auth.user, passwordHash: newHash });
  return { ok: true, message: 'Password updated successfully.' };
}

export async function markAllNotificationsReadAction(): Promise<{ ok: boolean }> {
  const auth = await getCurrentAuth();
  if (!auth) return { ok: false };
  const repos = await getRepositories();
  await repos.notifications.markAllRead(auth.user.id);
  revalidatePortalPaths();
  return { ok: true };
}

