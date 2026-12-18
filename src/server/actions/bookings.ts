'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  computeDailyAvailability,
  validateContiguousSelection,
} from '@/domain/availability';
import { SLOT_HOLD_TTL_SECONDS } from '@/domain/constants';
import {
  buildBookingCode,
  buildInvoiceNumber,
  formatIDR,
  formatTimeRangeWib,
  getJakartaNowParts,
} from '@/domain/format';
import { calculateRoomBookingPrice } from '@/domain/pricing';
import { calculateMonthlyQuotaSummary } from '@/domain/quota';
import type { Booking, Invoice } from '@/domain/schemas';
import { getCurrentAuth } from '@/server/auth/session';
import { getPaymentProvider } from '@/server/payments';
import { getRepositories } from '@/server/repositories';

const acquireHoldSchema = z.object({
  roomId: z.string().min(1),
  dateWib: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  selectedStartMinutes: z.array(z.number().int()).min(2),
  clientKey: z.string().min(4),
  previousHoldId: z.string().nullable().optional(),
});

export interface AcquireHoldActionResult {
  ok: boolean;
  error?: string;
  holdId?: string;
  expiresAt?: string;
  slots?: string[];
}

export async function acquireBookingHoldAction(
  rawInput: unknown,
): Promise<AcquireHoldActionResult> {
  const parsed = acquireHoldSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: 'Select at least 1 contiguous hour (2 slots) to continue.' };
  }

  const [repos, auth] = await Promise.all([getRepositories(), getCurrentAuth()]);
  const holderId = auth?.user.id ?? `guest:${parsed.data.clientKey}`;

  if (parsed.data.previousHoldId) {
    await repos.holds.releaseHold(parsed.data.previousHoldId);
  }

  const room = await repos.rooms.findById(parsed.data.roomId);
  if (!room || !room.active) {
    return { ok: false, error: 'Selected meeting room is unavailable.' };
  }

  const activeStatuses = new Set(['confirmed', 'checked_in', 'completed']);
  const [bookings, holds, blocked] = await Promise.all([
    repos.bookings.listByRoomAndDate(room.id, parsed.data.dateWib),
    repos.holds.listActiveSlotsForRoomDate(room.id, parsed.data.dateWib),
    repos.rooms.getBlockedSlots(room.id, parsed.data.dateWib),
  ]);

  const availability = computeDailyAvailability({
    dateWib: parsed.data.dateWib,
    bookedRanges: bookings
      .filter((b) => activeStatuses.has(b.status))
      .map((b) => ({ startMinute: b.startMinute, endMinute: b.endMinute })),
    activeHolds: holds.map((h) => ({ slotKey: h.slotKey, userId: h.userId })),
    blockedSlots: blocked,
    currentUserId: holderId,
  });

  const validation = validateContiguousSelection(
    parsed.data.selectedStartMinutes,
    availability,
  );
  if (!validation.valid || !validation.slotKeys) {
    return { ok: false, error: validation.reason ?? 'Selected slots are no longer available.' };
  }

  const holdId = `hold-${crypto.randomUUID().slice(0, 12)}`;
  const acquireRes = await repos.holds.acquireSlots({
    holdId,
    roomId: room.id,
    dateWib: parsed.data.dateWib,
    slots: validation.slotKeys,
    userId: holderId,
    ttlSeconds: SLOT_HOLD_TTL_SECONDS,
  });

  if (!acquireRes.acquired || !acquireRes.hold) {
    return {
      ok: false,
      error: `Slot ${acquireRes.conflictingSlot ?? ''} WIB was just locked by another user. Please pick another time.`,
    };
  }

  return {
    ok: true,
    holdId: acquireRes.hold.holdId,
    expiresAt: acquireRes.hold.expiresAt,
    slots: acquireRes.hold.slots,
  };
}

export async function releaseBookingHoldAction(holdId: string): Promise<{ ok: boolean }> {
  if (!holdId) return { ok: true };
  const repos = await getRepositories();
  await repos.holds.releaseHold(holdId);
  return { ok: true };
}

const createBookingSchema = z.object({
  holdId: z.string().min(1),
  roomId: z.string().min(1),
  dateWib: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startMinute: z.number().int(),
  endMinute: z.number().int(),
  title: z.string().min(2, 'Enter a meeting title.'),
  attendees: z.number().int().min(1),
  bookerName: z.string().min(2, 'Enter your name.'),
  bookerEmail: z.string().email('Enter a valid email address.'),
  guestEmails: z.array(z.string().email()).default([]),
  addOnIds: z.array(z.string()).default([]),
  applyQuota: z.boolean().default(false),
  clientKey: z.string().min(4),
});

export interface CreateBookingCheckoutResult {
  ok: boolean;
  error?: string;
  redirectUrl?: string;
  bookingId?: string;
  confirmedImmediately?: boolean;
}

export async function createBookingCheckoutAction(
  rawInput: unknown,
): Promise<CreateBookingCheckoutResult> {
  const parsed = createBookingSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please review your booking details.',
    };
  }

  const input = parsed.data;
  const [repos, auth] = await Promise.all([getRepositories(), getCurrentAuth()]);
  const holderId = auth?.user.id ?? `guest:${input.clientKey}`;

  // Verify the hold is still active and belongs to this holder
  const hold = await repos.holds.getHold(input.holdId);
  if (!hold || hold.userId !== holderId) {
    return {
      ok: false,
      error: 'Your 10-minute slot hold expired. Please re-select your time slots.',
    };
  }

  const room = await repos.rooms.findById(input.roomId);
  if (!room) return { ok: false, error: 'Room not found.' };
  if (input.attendees > room.capacity) {
    return {
      ok: false,
      error: `${room.name} accommodates up to ${room.capacity} attendees.`,
    };
  }

  const location = await repos.locations.findById(room.locationId);

  // Determine member status & remaining monthly quota securely on server
  let isMember = false;
  let availableQuotaHours = 0;

  if (auth?.company && auth.company.planId && auth.company.status === 'active') {
    isMember = true;
    const [plan, companyBookings] = await Promise.all([
      repos.plans.findById(auth.company.planId),
      repos.bookings.listByCompany(auth.company.id),
    ]);
    if (plan) {
      const monthKey = getJakartaNowParts().dateWib.slice(0, 7);
      const quotaSummary = calculateMonthlyQuotaSummary({
        monthKey,
        includedHours: plan.includedMeetingHours,
        bookings: companyBookings,
      });
      availableQuotaHours = quotaSummary.remainingQuotaHours;
    }
  }

  const durationMinutes = input.endMinute - input.startMinute;
  const durationHours = durationMinutes / 60;

  const breakdown = calculateRoomBookingPrice({
    hourlyRateIdr: room.hourlyRateIdr,
    durationMinutes,
    attendees: input.attendees,
    isMember,
    requestedQuotaHours: input.applyQuota ? durationHours : 0,
    availableQuotaHours,
    addOns: input.addOnIds.map((addOnId) => ({ addOnId })),
  });

  const nowIso = new Date().toISOString();
  const bookingId = `bk-${crypto.randomUUID().slice(0, 10)}`;
  const invSeq = await repos.billing.nextInvoiceSequence();
  const bookingCode = buildBookingCode(invSeq);
  const invoiceNumber = buildInvoiceNumber(invSeq);
  const invoiceId = `inv-${crypto.randomUUID().slice(0, 10)}`;

  const booking: Booking = {
    id: bookingId,
    bookingCode,
    roomId: room.id,
    locationId: room.locationId,
    companyId: auth?.company?.id ?? null,
    userId: holderId,
    bookerName: input.bookerName.trim(),
    bookerEmail: input.bookerEmail.trim().toLowerCase(),
    dateWib: input.dateWib,
    startMinute: input.startMinute,
    endMinute: input.endMinute,
    durationMinutes,
    title: input.title.trim(),
    attendees: input.attendees,
    guestEmails: input.guestEmails,
    addOns: breakdown.addOnLines.map((line) => ({
      addOnId: line.addOnId,
      name: line.name,
      quantity: line.quantity,
      unitPriceIdr: line.unitPriceIdr,
      totalIdr: line.totalIdr,
    })),
    quotaHoursApplied: breakdown.quotaHoursApplied,
    subtotalIdr: breakdown.subtotalBeforeTaxIdr,
    memberDiscountIdr: breakdown.memberDiscountIdr,
    quotaDiscountIdr: breakdown.quotaDiscountIdr,
    taxIdr: breakdown.taxIdr,
    totalIdr: breakdown.totalIdr,
    status: breakdown.fullyCoveredByQuota ? 'confirmed' : 'pending_payment',
    invoiceId,
    holdId: input.holdId,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const lineItems = [
    {
      description: `${room.name} (${room.code}) · ${durationHours}h on ${input.dateWib} ${formatTimeRangeWib(input.startMinute, input.endMinute)}`,
      quantity: durationHours,
      unitPriceIdr: breakdown.effectiveHourlyRateIdr,
      amountIdr: breakdown.roomAfterMemberDiscountIdr,
    },
    ...(breakdown.quotaDiscountIdr > 0
      ? [
          {
            description: `Virtual Office Plan Quota Applied (-${breakdown.quotaHoursApplied} h)`,
            quantity: 1,
            unitPriceIdr: -breakdown.quotaDiscountIdr,
            amountIdr: -breakdown.quotaDiscountIdr,
          },
        ]
      : []),
    ...breakdown.addOnLines.map((a) => ({
      description: `${a.name} (×${a.quantity})`,
      quantity: a.quantity,
      unitPriceIdr: a.unitPriceIdr,
      amountIdr: a.totalIdr,
    })),
  ];

  // Path A: Fully covered by included Virtual Office quota -> atomic instant confirm
  if (breakdown.fullyCoveredByQuota) {
    const confirmRes = await repos.bookings.confirmAtomically({
      booking,
      holdId: input.holdId,
    });
    if (!confirmRes.confirmed) {
      return {
        ok: false,
        error: confirmRes.reason ?? 'Room was just booked by another user.',
      };
    }

    const receiptInvoice: Invoice = {
      id: invoiceId,
      invoiceNumber,
      companyId: auth?.company?.id ?? null,
      userId: holderId,
      billedToName: auth?.company?.name ?? booking.bookerName,
      billedToEmail: booking.bookerEmail,
      type: 'booking',
      referenceId: bookingId,
      lineItems,
      subtotalIdr: 0,
      taxIdr: 0,
      totalIdr: 0,
      status: 'paid',
      dueDate: input.dateWib,
      paidAt: nowIso,
      paymentChannel: 'Virtual Office Plan Quota',
      externalPaymentId: null,
      createdAt: nowIso,
    };
    await repos.billing.saveInvoice(receiptInvoice);

    if (auth?.user.id) {
      await repos.notifications.add({
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        userId: auth.user.id,
        type: 'booking',
        title: `Confirmed via plan quota: ${room.name}`,
        body: `${input.dateWib} · ${formatTimeRangeWib(input.startMinute, input.endMinute)} (${breakdown.quotaHoursApplied} h deducted)`,
        href: '/portal/bookings',
        read: false,
        createdAt: nowIso,
      });
    }

    await repos.outbox.push({
      id: `email-${crypto.randomUUID().slice(0, 8)}`,
      to: booking.bookerEmail,
      subject: `[MeetingLab Booking] Confirmed via Plan Quota — ${room.name} (${booking.bookingCode})`,
      template: 'booking_confirmation',
      previewText: `${input.dateWib} ${formatTimeRangeWib(input.startMinute, input.endMinute)} · Covered by your monthly quota.`,
      bodyLines: [
        `Hi ${booking.bookerName},`,
        `Your reservation for ${room.name} (${room.code}) at ${location?.name ?? 'Central Jakarta'} is confirmed.`,
        `Date & Time: ${input.dateWib} · ${formatTimeRangeWib(input.startMinute, input.endMinute)}`,
        `Plan Quota Deducted: ${breakdown.quotaHoursApplied} h · Total due: Rp 0`,
      ],
      ctaLabel: 'View Booking & Add to Calendar',
      ctaHref: `/book/success/${bookingId}`,
      metadata: { bookingCode: booking.bookingCode, roomCode: room.code },
      createdAt: nowIso,
    });

    revalidatePath('/portal');
    revalidatePath('/portal/bookings');
    revalidatePath('/portal/usage');
    revalidatePath('/admin');

    return {
      ok: true,
      bookingId,
      confirmedImmediately: true,
      redirectUrl: `/book/success/${bookingId}`,
    };
  }

  // Path B: Paid booking -> save pending booking & invoice -> create Xendit / Mock checkout
  await repos.bookings.save(booking);

  const pendingInvoice: Invoice = {
    id: invoiceId,
    invoiceNumber,
    companyId: auth?.company?.id ?? null,
    userId: holderId,
    billedToName: auth?.company?.name ?? booking.bookerName,
    billedToEmail: booking.bookerEmail,
    type: 'booking',
    referenceId: bookingId,
    lineItems,
    subtotalIdr: breakdown.subtotalBeforeTaxIdr,
    taxIdr: breakdown.taxIdr,
    totalIdr: breakdown.totalIdr,
    status: 'pending',
    dueDate: input.dateWib,
    paidAt: null,
    paymentChannel: null,
    externalPaymentId: null,
    createdAt: nowIso,
  };
  await repos.billing.saveInvoice(pendingInvoice);

  const provider = getPaymentProvider();
  const checkout = await provider.createCheckout({
    invoiceId,
    invoiceNumber,
    externalId: invoiceNumber,
    kind: 'booking',
    referenceId: bookingId,
    amountIdr: breakdown.totalIdr,
    payerEmail: booking.bookerEmail,
    payerName: booking.bookerName,
    description: `MeetingLab Room Booking — ${room.name} (${input.dateWib} ${formatTimeRangeWib(input.startMinute, input.endMinute)})`,
    successRedirectUrl: `/book/success/${bookingId}`,
    failureRedirectUrl: `/book?room=${room.id}&date=${input.dateWib}&payment=failed`,
  });

  await repos.billing.saveInvoice({
    ...pendingInvoice,
    externalPaymentId: checkout.paymentId,
  });

  await repos.outbox.push({
    id: `email-${crypto.randomUUID().slice(0, 8)}`,
    to: booking.bookerEmail,
    subject: `[MeetingLab Invoice] ${invoiceNumber} awaiting payment (${formatIDR(breakdown.totalIdr)})`,
    template: 'invoice',
    previewText: `Complete payment within 10 minutes to lock ${room.name} on ${input.dateWib}.`,
    bodyLines: [
      `Hi ${booking.bookerName},`,
      `Your slots for ${room.name} on ${input.dateWib} (${formatTimeRangeWib(input.startMinute, input.endMinute)}) are held for 10 minutes.`,
      `Total due (incl. PPN 11%): ${formatIDR(breakdown.totalIdr)}`,
    ],
    ctaLabel: 'Complete Payment',
    ctaHref: checkout.checkoutUrl,
    metadata: { invoiceNumber, bookingCode },
    createdAt: nowIso,
  });

  return {
    ok: true,
    bookingId,
    confirmedImmediately: false,
    redirectUrl: checkout.checkoutUrl,
  };
}

