'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  computeDailyAvailability,
  formatSelectedBlocksWib,
  validateSlotSelection,
} from '@/domain/availability';
import { SLOT_GRANULARITY_MINUTES, SLOT_HOLD_TTL_SECONDS } from '@/domain/constants';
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

const dateSelectionItemSchema = z.object({
  dateWib: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startMinutes: z.array(z.number().int()).min(1),
});

const acquireHoldSchema = z.object({
  roomId: z.string().min(1),
  dateWib: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  selectedStartMinutes: z.array(z.number().int()).min(1).optional(),
  selectionsByDate: z.array(dateSelectionItemSchema).min(1).optional(),
  clientKey: z.string().min(4),
  previousHoldId: z.string().nullable().optional(),
  previousHoldIds: z.array(z.string()).optional(),
});

export interface AcquireHoldActionResult {
  ok: boolean;
  error?: string;
  holdId?: string;
  holdIds?: string[];
  expiresAt?: string;
  slots?: string[];
}

function normalizeSelectionsByDate(input: {
  dateWib?: string;
  selectedStartMinutes?: number[];
  selectionsByDate?: Array<{ dateWib: string; startMinutes: number[] }>;
}): Array<{ dateWib: string; startMinutes: number[] }> {
  if (input.selectionsByDate && input.selectionsByDate.length > 0) {
    const merged = new Map<string, Set<number>>();
    for (const entry of input.selectionsByDate) {
      if (entry.startMinutes.length === 0) continue;
      const set = merged.get(entry.dateWib) ?? new Set<number>();
      for (const m of entry.startMinutes) set.add(m);
      merged.set(entry.dateWib, set);
    }
    return [...merged.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dateWib, mins]) => ({
        dateWib,
        startMinutes: [...mins].sort((a, b) => a - b),
      }));
  }
  if (input.dateWib && input.selectedStartMinutes && input.selectedStartMinutes.length > 0) {
    return [
      {
        dateWib: input.dateWib,
        startMinutes: [...new Set(input.selectedStartMinutes)].sort((a, b) => a - b),
      },
    ];
  }
  return [];
}

export async function acquireBookingHoldAction(
  rawInput: unknown,
): Promise<AcquireHoldActionResult> {
  const parsed = acquireHoldSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: 'Select at least 1 hour to continue.' };
  }

  const normalized = normalizeSelectionsByDate(parsed.data);
  if (normalized.length === 0) {
    return { ok: false, error: 'Select at least 1 hour to continue.' };
  }

  const [repos, auth] = await Promise.all([getRepositories(), getCurrentAuth()]);
  const holderId = auth?.user.id ?? `guest:${parsed.data.clientKey}`;

  // Release any previous holds from this checkout session cleanly
  const prevHoldIds = new Set<string>(parsed.data.previousHoldIds ?? []);
  if (parsed.data.previousHoldId) prevHoldIds.add(parsed.data.previousHoldId);
  if (prevHoldIds.size > 0) {
    await Promise.all([...prevHoldIds].map((id) => repos.holds.releaseHold(id)));
  }

  const room = await repos.rooms.findById(parsed.data.roomId);
  if (!room || !room.active) {
    return { ok: false, error: 'Selected meeting room is unavailable.' };
  }

  const activeStatuses = new Set(['confirmed', 'checked_in', 'completed']);
  const acquiredHoldIds: string[] = [];
  const allAcquiredSlotLabels: string[] = [];
  let earliestExpiresAt: string | undefined;

  for (const item of normalized) {
    const [bookings, holds, blocked] = await Promise.all([
      repos.bookings.listByRoomAndDate(room.id, item.dateWib),
      repos.holds.listActiveSlotsForRoomDate(room.id, item.dateWib),
      repos.rooms.getBlockedSlots(room.id, item.dateWib),
    ]);

    const availability = computeDailyAvailability({
      dateWib: item.dateWib,
      bookedRanges: bookings
        .filter((b) => activeStatuses.has(b.status))
        .map((b) => ({ startMinute: b.startMinute, endMinute: b.endMinute })),
      activeHolds: holds.map((h) => ({ slotKey: h.slotKey, userId: h.userId })),
      blockedSlots: blocked,
      currentUserId: holderId,
    });

    const validation = validateSlotSelection(item.startMinutes, availability);
    if (!validation.valid || !validation.slotKeys) {
      await Promise.all(acquiredHoldIds.map((id) => repos.holds.releaseHold(id)));
      return {
        ok: false,
        error: `${item.dateWib}: ${validation.reason ?? 'Selected slots are no longer available.'}`,
      };
    }

    const holdId = `hold-${crypto.randomUUID().slice(0, 12)}`;
    const acquireRes = await repos.holds.acquireSlots({
      holdId,
      roomId: room.id,
      dateWib: item.dateWib,
      slots: validation.slotKeys,
      userId: holderId,
      ttlSeconds: SLOT_HOLD_TTL_SECONDS,
    });

    if (!acquireRes.acquired || !acquireRes.hold) {
      await Promise.all(acquiredHoldIds.map((id) => repos.holds.releaseHold(id)));
      return {
        ok: false,
        error: `Slot ${acquireRes.conflictingSlot ?? ''} WIB on ${item.dateWib} was just locked by another user. Please pick another time.`,
      };
    }

    acquiredHoldIds.push(acquireRes.hold.holdId);
    if (!earliestExpiresAt || acquireRes.hold.expiresAt < earliestExpiresAt) {
      earliestExpiresAt = acquireRes.hold.expiresAt;
    }
    for (const s of acquireRes.hold.slots) {
      allAcquiredSlotLabels.push(`${item.dateWib} ${s}`);
    }
  }

  return {
    ok: true,
    holdId: acquiredHoldIds[0],
    holdIds: acquiredHoldIds,
    expiresAt: earliestExpiresAt,
    slots: allAcquiredSlotLabels,
  };
}

export async function releaseBookingHoldAction(
  holdIdOrIds: string | string[],
): Promise<{ ok: boolean }> {
  const ids = Array.isArray(holdIdOrIds) ? holdIdOrIds : holdIdOrIds ? [holdIdOrIds] : [];
  if (ids.length === 0) return { ok: true };
  const repos = await getRepositories();
  await Promise.all(ids.filter(Boolean).map((id) => repos.holds.releaseHold(id)));
  return { ok: true };
}

const createBookingSchema = z.object({
  holdId: z.string().min(1),
  holdIds: z.array(z.string().min(1)).optional(),
  roomId: z.string().min(1),
  dateWib: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startMinute: z.number().int(),
  endMinute: z.number().int(),
  selectedStartMinutes: z.array(z.number().int()).min(1).optional(),
  selectionsByDate: z.array(dateSelectionItemSchema).min(1).optional(),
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

  // Verify every active hold belongs to this holder
  const allHoldIds = Array.from(
    new Set(input.holdIds && input.holdIds.length > 0 ? input.holdIds : [input.holdId]),
  );
  const holdRecords = await Promise.all(allHoldIds.map((id) => repos.holds.getHold(id)));
  const holdByDate = new Map<string, string>();
  for (const h of holdRecords) {
    if (!h || h.userId !== holderId) {
      return {
        ok: false,
        error: 'Your 10-minute slot hold expired. Please re-select your time slots.',
      };
    }
    holdByDate.set(h.dateWib, h.holdId);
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

  // Re-validate every selected date & block (supports 1h, adjacent hours, separate hours, AND multiple dates!)
  const normalizedDates = normalizeSelectionsByDate({
    dateWib: input.dateWib,
    selectedStartMinutes:
      input.selectedStartMinutes && input.selectedStartMinutes.length > 0
        ? input.selectedStartMinutes
        : Array.from(
            {
              length: Math.max(
                1,
                Math.floor((input.endMinute - input.startMinute) / SLOT_GRANULARITY_MINUTES),
              ),
            },
            (_, idx) => input.startMinute + idx * SLOT_GRANULARITY_MINUTES,
          ),
    selectionsByDate: input.selectionsByDate,
  });

  if (normalizedDates.length === 0) {
    return { ok: false, error: 'Select at least 1 hour to continue.' };
  }

  const activeStatuses = new Set(['confirmed', 'checked_in', 'completed']);
  const datedBlocks: Array<{
    dateWib: string;
    holdId: string;
    startMinute: number;
    endMinute: number;
    durationMinutes: number;
  }> = [];
  const scheduleParts: string[] = [];

  for (const entry of normalizedDates) {
    const [sameDayBookings, holds, blocked] = await Promise.all([
      repos.bookings.listByRoomAndDate(room.id, entry.dateWib),
      repos.holds.listActiveSlotsForRoomDate(room.id, entry.dateWib),
      repos.rooms.getBlockedSlots(room.id, entry.dateWib),
    ]);
    const liveAvailability = computeDailyAvailability({
      dateWib: entry.dateWib,
      bookedRanges: sameDayBookings
        .filter((b) => activeStatuses.has(b.status))
        .map((b) => ({ startMinute: b.startMinute, endMinute: b.endMinute })),
      activeHolds: holds.map((h) => ({ slotKey: h.slotKey, userId: h.userId })),
      blockedSlots: blocked,
      currentUserId: holderId,
    });
    const blockValidation = validateSlotSelection(entry.startMinutes, liveAvailability);
    if (!blockValidation.valid || !blockValidation.blocks || blockValidation.blocks.length === 0) {
      return {
        ok: false,
        error: `${entry.dateWib}: ${blockValidation.reason ?? 'Selected slots are no longer available.'}`,
      };
    }

    const entryHoldId = holdByDate.get(entry.dateWib) ?? input.holdId;
    scheduleParts.push(`${entry.dateWib} (${formatSelectedBlocksWib(blockValidation.blocks)})`);
    for (const blk of blockValidation.blocks) {
      datedBlocks.push({
        dateWib: entry.dateWib,
        holdId: entryHoldId,
        startMinute: blk.startMinute,
        endMinute: blk.endMinute,
        durationMinutes: blk.durationMinutes,
      });
    }
  }

  const durationMinutes = datedBlocks.reduce((sum, b) => sum + b.durationMinutes, 0);
  const durationHours = durationMinutes / 60;
  const scheduleSummaryWib = scheduleParts.join(' · ');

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
  const invSeq = await repos.billing.nextInvoiceSequence();
  const invoiceNumber = buildInvoiceNumber(invSeq);
  const invoiceId = `inv-${crypto.randomUUID().slice(0, 10)}`;

  // Build one Booking record per (dateWib, contiguous block), all linked by invoiceId
  let quotaRemainingToAllocate = breakdown.quotaHoursApplied;
  const bookingsToSave: Booking[] = datedBlocks.map((block, idx) => {
    const blockHours = block.durationMinutes / 60;
    const blockQuota = Math.min(blockHours, quotaRemainingToAllocate);
    quotaRemainingToAllocate = Math.max(0, quotaRemainingToAllocate - blockQuota);

    const blockAddOns = idx === 0 ? breakdown.addOnLines : [];
    const blockPrice = calculateRoomBookingPrice({
      hourlyRateIdr: room.hourlyRateIdr,
      durationMinutes: block.durationMinutes,
      attendees: input.attendees,
      isMember,
      requestedQuotaHours: blockQuota,
      availableQuotaHours: blockQuota,
      addOns: blockAddOns.map((a) => ({ addOnId: a.addOnId, quantity: a.quantity })),
    });

    const isPrimary = idx === 0;
    return {
      id: `bk-${crypto.randomUUID().slice(0, 10)}`,
      bookingCode: isPrimary ? buildBookingCode(invSeq) : `${buildBookingCode(invSeq)}-${idx + 1}`,
      roomId: room.id,
      locationId: room.locationId,
      companyId: auth?.company?.id ?? null,
      userId: holderId,
      bookerName: input.bookerName.trim(),
      bookerEmail: input.bookerEmail.trim().toLowerCase(),
      dateWib: block.dateWib,
      startMinute: block.startMinute,
      endMinute: block.endMinute,
      durationMinutes: block.durationMinutes,
      title:
        datedBlocks.length > 1
          ? `${input.title.trim()} (Session ${idx + 1}/${datedBlocks.length})`
          : input.title.trim(),
      attendees: input.attendees,
      guestEmails: input.guestEmails,
      addOns: blockAddOns.map((line) => ({
        addOnId: line.addOnId,
        name: line.name,
        quantity: line.quantity,
        unitPriceIdr: line.unitPriceIdr,
        totalIdr: line.totalIdr,
      })),
      quotaHoursApplied: blockQuota,
      subtotalIdr: blockPrice.subtotalBeforeTaxIdr,
      memberDiscountIdr: blockPrice.memberDiscountIdr,
      quotaDiscountIdr: blockPrice.quotaDiscountIdr,
      taxIdr: blockPrice.taxIdr,
      totalIdr: blockPrice.totalIdr,
      status: breakdown.fullyCoveredByQuota ? 'confirmed' : 'pending_payment',
      invoiceId,
      holdId: block.holdId,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });

  const booking = bookingsToSave[0];
  const bookingId = booking.id;
  const bookingCode = booking.bookingCode;

  const lineItems = [
    ...datedBlocks.map((block) => {
      const hrs = block.durationMinutes / 60;
      return {
        description: `${room.name} (${room.code}) · ${hrs}h on ${block.dateWib} ${formatTimeRangeWib(block.startMinute, block.endMinute)}`,
        quantity: hrs,
        unitPriceIdr: breakdown.effectiveHourlyRateIdr,
        amountIdr: Math.round(breakdown.effectiveHourlyRateIdr * hrs),
      };
    }),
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

  // Path A: Fully covered by included Virtual Office quota -> atomic instant confirm for every block
  if (breakdown.fullyCoveredByQuota) {
    for (let i = 0; i < bookingsToSave.length; i += 1) {
      const current = bookingsToSave[i];
      const hasLaterWithSameHold = bookingsToSave
        .slice(i + 1)
        .some((later) => later.holdId && later.holdId === current.holdId);
      const confirmRes = await repos.bookings.confirmAtomically({
        booking: current,
        holdId: hasLaterWithSameHold ? null : current.holdId,
      });
      if (!confirmRes.confirmed) {
        return {
          ok: false,
          error: confirmRes.reason ?? 'Room was just booked by another user.',
        };
      }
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
      dueDate: booking.dateWib,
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
        body: `${scheduleSummaryWib} (${breakdown.quotaHoursApplied} h deducted)`,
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
      previewText: `${scheduleSummaryWib} · Covered by your monthly quota.`,
      bodyLines: [
        `Hi ${booking.bookerName},`,
        `Your reservation for ${room.name} (${room.code}) at ${location?.name ?? 'Central Jakarta'} is confirmed.`,
        `Schedule: ${scheduleSummaryWib}`,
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

  // Path B: Paid booking -> save all pending block bookings & invoice -> create Xendit / Mock checkout
  await Promise.all(bookingsToSave.map((b) => repos.bookings.save(b)));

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
    dueDate: booking.dateWib,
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
    description: `MeetingLab Room Booking — ${room.name} (${scheduleSummaryWib})`,
    successRedirectUrl: `/book/success/${bookingId}`,
    failureRedirectUrl: `/book?room=${room.id}&date=${booking.dateWib}&payment=failed`,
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
    previewText: `Complete payment within 10 minutes to lock ${room.name}.`,
    bodyLines: [
      `Hi ${booking.bookerName},`,
      `Your slots for ${room.name} (${scheduleSummaryWib}) are held for 10 minutes.`,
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

