'use server';

import crypto from 'node:crypto';
import { del } from '@vercel/blob';
import { revalidatePath } from 'next/cache';
import { PPN_RATE } from '@/domain/constants';
import {
  addDaysToDateWib,
  buildBookingCode,
  buildInvoiceNumber,
  formatIDR,
  getJakartaNowParts,
} from '@/domain/format';
import { getMemberHourlyRateIdr } from '@/domain/pricing';
import { slugifyRoomName } from '@/domain/rooms';
import {
  adminRoomSaveInputSchema,
  leadStatusSchema,
  logMailInputSchema,
  type Booking,
  type Invoice,
  type LeadStatus,
  type MailItem,
  type Room,
} from '@/domain/schemas';
import { requireAdmin } from '@/server/auth/session';
import { getAppConfig } from '@/server/config';
import { getRepositories } from '@/server/repositories';
import { resetAndSeedStore } from '@/server/seed/reset';

function isVercelBlobUrl(url: string | undefined): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname.endsWith('.public.blob.vercel-storage.com');
  } catch {
    return false;
  }
}

async function cleanupOrphanedVercelBlob(
  oldUrl: string | undefined,
  otherRooms: Room[],
): Promise<void> {
  if (!getAppConfig().useVercelBlob || !isVercelBlobUrl(oldUrl)) return;
  const stillReferenced = otherRooms.some((r) => r.imageUrl === oldUrl);
  if (stillReferenced) return;
  try {
    await del(oldUrl);
  } catch {
    // Non-blocking cleanup: never fail room updates if blob delete hiccups
  }
}

export interface AdminActionResult {
  ok: boolean;
  error?: string;
  message?: string;
  room?: Room;
}

function revalidateAllAdminAndPortal(extraSlug?: string) {
  revalidatePath('/');
  revalidatePath('/admin');
  revalidatePath('/admin/mail');
  revalidatePath('/admin/tenants');
  revalidatePath('/admin/rooms');
  revalidatePath('/admin/leads');
  revalidatePath('/admin/revenue');
  revalidatePath('/admin/demo');
  revalidatePath('/portal');
  revalidatePath('/portal/mail');
  revalidatePath('/portal/bookings');
  revalidatePath('/portal/billing');
  revalidatePath('/rooms');
  revalidatePath('/book');
  revalidatePath('/locations');
  if (extraSlug) {
    revalidatePath(`/rooms/${extraSlug}`);
  }
}

export async function checkInBookingAction(bookingId: string): Promise<AdminActionResult> {
  await requireAdmin();
  const repos = await getRepositories();
  const booking = await repos.bookings.findById(bookingId);
  if (!booking) return { ok: false, error: 'Booking not found.' };

  await repos.bookings.save({
    ...booking,
    status: 'checked_in',
    updatedAt: new Date().toISOString(),
  });
  revalidateAllAdminAndPortal();
  return { ok: true, message: `Checked in ${booking.bookingCode} (${booking.bookerName}).` };
}

export async function logIncomingMailAction(rawInput: unknown): Promise<AdminActionResult> {
  const auth = await requireAdmin();
  const parsed = logMailInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please fill all required mail fields.',
    };
  }

  const repos = await getRepositories();
  const company = await repos.companies.findById(parsed.data.companyId);
  if (!company) return { ok: false, error: 'Tenant company not found.' };

  const location = await repos.locations.findById(parsed.data.locationId);
  const nowIso = new Date().toISOString();

  const mailItem: MailItem = {
    id: `mail-${crypto.randomUUID().slice(0, 10)}`,
    companyId: company.id,
    locationId: parsed.data.locationId,
    category: parsed.data.category,
    sender: parsed.data.sender.trim(),
    subject: parsed.data.subject.trim(),
    trackingNumber: parsed.data.trackingNumber?.trim() || undefined,
    receivedAt: nowIso,
    status: 'arrived',
    envelopeVariant: parsed.data.envelopeVariant,
    photoUrl: parsed.data.photoUrl?.trim() || undefined,
    notes: parsed.data.notes?.trim() || undefined,
    loggedByAdminId: auth.user.id,
    updatedAt: nowIso,
  };

  await repos.mail.save(mailItem);

  // Instantly notify all portal members of this company & push Demo Inbox email
  const members = await repos.users.listByCompany(company.id);
  for (const member of members) {
    await repos.notifications.add({
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      userId: member.id,
      type: 'mail',
      title: `New mail arrived from ${mailItem.sender}`,
      body: `${mailItem.subject} · Logged at ${location?.shortName ?? 'Central Jakarta'}`,
      href: `/portal/mail?item=${mailItem.id}`,
      read: false,
      createdAt: nowIso,
    });
  }

  const primaryMember = members.find((m) => m.role === 'tenant_owner') ?? members[0];
  if (primaryMember) {
    await repos.outbox.push({
      id: `email-${crypto.randomUUID().slice(0, 8)}`,
      to: primaryMember.email,
      subject: `[MeetingLab Mail] New ${mailItem.category.replace('_', ' ')} arrived — ${mailItem.sender}`,
      template: 'mail_arrived',
      previewText: `${mailItem.subject} received at ${location?.name ?? 'Central Jakarta'}.`,
      bodyLines: [
        `Hi ${primaryMember.name},`,
        `A new item for ${company.name} has just been logged at ${location?.name ?? 'MeetingLab'}.`,
        `Sender: ${mailItem.sender}`,
        `Item: ${mailItem.subject}`,
        mailItem.trackingNumber ? `Tracking: ${mailItem.trackingNumber}` : '',
        'Open your Tenant Portal to request a digital PDF scan, GoSend forwarding, or pickup.',
      ].filter(Boolean),
      ctaLabel: 'Open Mail & Packages',
      ctaHref: `/portal/mail?item=${mailItem.id}`,
      metadata: { mailId: mailItem.id, company: company.name },
      createdAt: nowIso,
    });
  }

  revalidateAllAdminAndPortal();
  return {
    ok: true,
    message: `Logged "${mailItem.subject}" for ${company.name} — portal notification delivered instantly.`,
  };
}

export async function adminUpdateMailStatusAction(params: {
  mailId: string;
  status: 'scanned' | 'forwarded' | 'pickup_ready' | 'collected' | 'archived';
  note?: string;
}): Promise<AdminActionResult> {
  await requireAdmin();
  const repos = await getRepositories();
  const item = await repos.mail.findById(params.mailId);
  if (!item) return { ok: false, error: 'Mail item not found.' };

  const nowIso = new Date().toISOString();
  const updated: MailItem = {
    ...item,
    status: params.status,
    scanSummary:
      params.status === 'scanned'
        ? item.scanSummary ??
          `300 DPI PDF scan uploaded by lobby concierge (${new Date().toLocaleDateString('en-GB')}). Original sealed in Mail Vault.`
        : item.scanSummary,
    notes: params.note?.trim() ? params.note.trim() : item.notes,
    updatedAt: nowIso,
  };

  await repos.mail.save(updated);

  const members = await repos.users.listByCompany(item.companyId);
  const statusLabels: Record<typeof params.status, string> = {
    scanned: '300 DPI PDF scan is ready to view',
    forwarded: 'Dispatched via GoSend / courier',
    pickup_ready: 'Ready for front-desk pickup',
    collected: 'Marked collected at lobby desk',
    archived: 'Archived in digital mailroom',
  };

  await Promise.all(
    members.map((member) =>
      repos.notifications.add({
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        userId: member.id,
        type: 'mail',
        title: `Mail update: ${item.sender}`,
        body: `${item.subject} — ${statusLabels[params.status]}.`,
        href: `/portal/mail?item=${item.id}`,
        read: false,
        createdAt: nowIso,
      }),
    ),
  );

  revalidateAllAdminAndPortal();
  return {
    ok: true,
    message: `Updated "${item.subject}" to ${params.status.replace('_', ' ')} and notified tenant.`,
  };
}

export async function updateRoomConfigAction(params: {
  roomId: string;
  hourlyRateIdr: number;
  active: boolean;
}): Promise<AdminActionResult> {
  await requireAdmin();
  if (!Number.isFinite(params.hourlyRateIdr) || params.hourlyRateIdr < 50_000) {
    return { ok: false, error: 'Hourly rate must be at least Rp 50.000.' };
  }

  const repos = await getRepositories();
  const room = await repos.rooms.findById(params.roomId);
  if (!room) return { ok: false, error: 'Room not found.' };

  const rounded = Math.round(params.hourlyRateIdr);
  await repos.rooms.save({
    ...room,
    hourlyRateIdr: rounded,
    memberHourlyRateIdr: getMemberHourlyRateIdr(rounded),
    active: params.active,
  });

  revalidateAllAdminAndPortal(room.slug);
  return {
    ok: true,
    message: `Updated ${room.code} to ${formatIDR(rounded)}/h (member ${formatIDR(getMemberHourlyRateIdr(rounded))}/h).`,
  };
}

export async function saveRoomDetailsAction(rawInput: unknown): Promise<AdminActionResult> {
  await requireAdmin();
  const parsed = adminRoomSaveInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please check the room details and try again.',
    };
  }

  const input = parsed.data;
  const repos = await getRepositories();
  const [location, allRooms] = await Promise.all([
    repos.locations.findById(input.locationId),
    repos.rooms.listAll(),
  ]);
  if (!location) {
    return { ok: false, error: 'Selected Central Jakarta hub not found.' };
  }

  const normalizedCode = input.code.toUpperCase();
  const duplicateCode = allRooms.find(
    (r) => r.code.toUpperCase() === normalizedCode && r.id !== input.roomId,
  );
  if (duplicateCode) {
    return {
      ok: false,
      error: `Room code ${normalizedCode} is already used by ${duplicateCode.name}.`,
    };
  }

  const roundedRate = Math.round(input.hourlyRateIdr);
  const memberRate = getMemberHourlyRateIdr(roundedRate);
  const cleanedAmenities = Array.from(
    new Set(input.amenities.map((a) => a.trim()).filter(Boolean)),
  );
  const cleanedImageUrl = input.imageUrl?.trim() ? input.imageUrl.trim() : undefined;
  const cleanedBadge = input.featuredBadge?.trim() ? input.featuredBadge.trim() : undefined;
  const roundedRating = Math.round(input.rating * 10) / 10;

  if (input.roomId) {
    const existing = allRooms.find((r) => r.id === input.roomId);
    if (!existing) {
      return { ok: false, error: 'Room not found.' };
    }

    const updated: Room = {
      ...existing,
      locationId: input.locationId,
      code: normalizedCode,
      name: input.name,
      type: input.type,
      capacity: input.capacity,
      hourlyRateIdr: roundedRate,
      memberHourlyRateIdr: memberRate,
      description: input.description,
      amenities: cleanedAmenities,
      rating: roundedRating,
      reviewCount: input.reviewCount,
      featuredBadge: cleanedBadge,
      imageVariant: input.imageVariant,
      imageUrl: cleanedImageUrl,
      active: input.active,
    };

    await repos.rooms.save(updated);
    if (existing.imageUrl && existing.imageUrl !== updated.imageUrl) {
      await cleanupOrphanedVercelBlob(
        existing.imageUrl,
        allRooms.filter((r) => r.id !== updated.id),
      );
    }
    revalidateAllAdminAndPortal(updated.slug);
    return {
      ok: true,
      room: updated,
      message: `Saved ${updated.name} (${updated.code}) — live immediately on /rooms.`,
    };
  }

  // Create a brand-new room
  const baseSlug = slugifyRoomName(location.shortName, input.name);
  let slug = baseSlug;
  let suffix = 2;
  while (allRooms.some((r) => r.slug === slug)) {
    slug = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  const siblingCount = allRooms.filter((r) => r.locationId === input.locationId).length;
  const newRoom: Room = {
    id: `room-custom-${crypto.randomUUID().slice(0, 8)}`,
    slug,
    code: normalizedCode,
    locationId: input.locationId,
    name: input.name,
    type: input.type,
    capacity: input.capacity,
    hourlyRateIdr: roundedRate,
    memberHourlyRateIdr: memberRate,
    amenities: cleanedAmenities,
    description: input.description,
    floorPosition: {
      zone: siblingCount % 2 === 0 ? 'North Annex' : 'South Annex',
      x: 10 + (siblingCount % 3) * 28,
      y: 54,
      w: 24,
      h: 32,
    },
    imageVariant: input.imageVariant,
    imageUrl: cleanedImageUrl,
    rating: roundedRating,
    reviewCount: input.reviewCount,
    featuredBadge: cleanedBadge,
    active: input.active,
  };

  await repos.rooms.save(newRoom);
  revalidateAllAdminAndPortal(newRoom.slug);
  return {
    ok: true,
    room: newRoom,
    message: `Created ${newRoom.name} (${newRoom.code}) — now live in /rooms and /book.`,
  };
}

export async function deleteRoomAction(roomId: string): Promise<AdminActionResult> {
  await requireAdmin();
  const repos = await getRepositories();
  const allRooms = await repos.rooms.listAll();
  const target = allRooms.find((r) => r.id === roomId);
  if (!target) {
    return { ok: false, error: 'Room not found.' };
  }

  const remainingActive = allRooms.filter((r) => r.id !== roomId && r.active).length;
  if (remainingActive === 0) {
    return {
      ok: false,
      error: 'At least one active bookable room must remain available.',
    };
  }

  await repos.rooms.delete(roomId);
  await cleanupOrphanedVercelBlob(
    target.imageUrl,
    allRooms.filter((r) => r.id !== roomId),
  );
  revalidateAllAdminAndPortal(target.slug);
  return {
    ok: true,
    message: `Removed ${target.name} (${target.code}) from inventory.`,
  };
}

export async function updateRoomMaintenanceBlocksAction(params: {
  roomId: string;
  dateWib: string;
  slots: string[];
}): Promise<AdminActionResult> {
  await requireAdmin();
  const repos = await getRepositories();
  await repos.rooms.setBlockedSlots(params.roomId, params.dateWib, params.slots);
  revalidateAllAdminAndPortal();
  return {
    ok: true,
    message:
      params.slots.length > 0
        ? `Blocked ${params.slots.length} slot(s) for maintenance on ${params.dateWib}.`
        : `Cleared maintenance blocks for ${params.dateWib}.`,
  };
}

export async function updateLeadStatusAction(
  leadId: string,
  status: LeadStatus,
): Promise<AdminActionResult> {
  await requireAdmin();
  const parsed = leadStatusSchema.safeParse(status);
  if (!parsed.success) return { ok: false, error: 'Invalid lead status.' };

  const repos = await getRepositories();
  const lead = await repos.leads.findById(leadId);
  if (!lead) return { ok: false, error: 'Lead not found.' };

  await repos.leads.save({ ...lead, status: parsed.data });
  revalidateAllAdminAndPortal();
  return { ok: true, message: `Updated ${lead.companyName} lead to ${parsed.data}.` };
}

// DEMO CONTROLS
export async function adminResetDemoDataAction(): Promise<AdminActionResult> {
  const auth = await requireAdmin();
  const repos = await getRepositories({ skipAutoSeed: true });
  const summary = await resetAndSeedStore(repos);
  // Restore the active admin session so resetting Redis does not sign the admin out mid-pitch
  const remainingSec = Math.max(
    3600,
    Math.floor((new Date(auth.session.expiresAt).getTime() - Date.now()) / 1000),
  );
  await repos.sessions.create(auth.session, remainingSec);
  revalidateAllAdminAndPortal();
  return {
    ok: true,
    message: `Demo data reset (${summary.companies} companies, ${summary.bookings} bookings, ${summary.mail} mail items, ${summary.invoices} invoices).`,
  };
}

export async function adminSimulateBillingCycleAction(): Promise<AdminActionResult> {
  await requireAdmin();
  const repos = await getRepositories();
  const todayWib = getJakartaNowParts().dateWib;
  const nowIso = new Date().toISOString();

  const [subs, plans, companies] = await Promise.all([
    repos.subscriptions.listAll(),
    repos.plans.listAll(),
    repos.companies.listAll(),
  ]);

  const planMap = new Map(plans.map((p) => [p.id, p]));
  const compMap = new Map(companies.map((c) => [c.id, c]));

  let renewalsGenerated = 0;
  let failedRetryCompany = '';

  // Renew up to 6 active subscriptions so demo stays crisp, ALWAYS putting PT Nusantara Kreatif Digital
  // first (Redis SMEMBERS is unordered) so its failed→retry demo is 100% deterministic.
  const activeSubs = subs
    .filter((s) => s.status !== 'cancelled')
    .sort((a, b) => {
      if (a.companyId === 'comp-nusantara') return -1;
      if (b.companyId === 'comp-nusantara') return 1;
      return a.companyId.localeCompare(b.companyId);
    })
    .slice(0, 6);

  const results = await Promise.all(
    activeSubs.map(async (sub) => {
      const company = compMap.get(sub.companyId);
      const plan = planMap.get(sub.planId);
      if (!company || !plan) return { renewed: 0, retryCompany: '' };

      const [owners, invSeq] = await Promise.all([
        repos.users.listByCompany(company.id),
        repos.billing.nextInvoiceSequence(),
      ]);
      const owner = owners.find((u) => u.role === 'tenant_owner') ?? owners[0];
      if (!owner) return { renewed: 0, retryCompany: '' };

      const basePrice =
        sub.cycle === 'yearly' ? plan.yearlyPriceIdr : plan.monthlyPriceIdr;
      const taxIdr = Math.round(basePrice * PPN_RATE);
      const invoiceNumber = buildInvoiceNumber(invSeq);

      const isDemoRetryTarget = company.id === 'comp-nusantara';

      if (isDemoRetryTarget) {
        const retryInvoice: Invoice = {
          id: `inv-cycle-${crypto.randomUUID().slice(0, 8)}`,
          invoiceNumber,
          companyId: company.id,
          userId: owner.id,
          billedToName: company.name,
          billedToEmail: owner.email,
          type: 'renewal',
          referenceId: sub.id,
          lineItems: [
            {
              description: `${plan.name} Virtual Office — Auto-Renewal Cycle (Retry Scheduled)`,
              quantity: 1,
              unitPriceIdr: basePrice,
              amountIdr: basePrice,
            },
          ],
          subtotalIdr: basePrice,
          taxIdr,
          totalIdr: basePrice + taxIdr,
          status: 'overdue',
          dueDate: todayWib,
          paidAt: null,
          paymentChannel: null,
          externalPaymentId: null,
          createdAt: nowIso,
        };
        await Promise.all([
          repos.billing.saveInvoice(retryInvoice),
          repos.subscriptions.save({
            ...sub,
            status: 'retrying',
            retryCount: sub.retryCount + 1,
            updatedAt: nowIso,
          }),
          repos.companies.save({ ...company, status: 'past_due' }),
          repos.notifications.add({
            id: `notif-${crypto.randomUUID().slice(0, 8)}`,
            userId: owner.id,
            type: 'billing',
            title: `Renewal payment failed — auto-retry scheduled`,
            body: `Invoice ${invoiceNumber} (${formatIDR(retryInvoice.totalIdr)}) could not auto-debit. Pay manually via Xendit to avoid interruption.`,
            href: '/portal/billing',
            read: false,
            createdAt: nowIso,
          }),
          repos.outbox.push({
            id: `email-${crypto.randomUUID().slice(0, 8)}`,
            to: owner.email,
            subject: `[MeetingLab Action Required] Renewal ${invoiceNumber} failed — retry in 3 days`,
            template: 'payment_retry',
            previewText: `Xendit recurring attempt failed for ${company.name}. Settle manually anytime.`,
            bodyLines: [
              `Hi ${owner.name},`,
              `Our scheduled Xendit recurring charge for ${plan.name} (${formatIDR(retryInvoice.totalIdr)}) failed.`,
              'Xendit will automatically retry in 3 days, or you can settle immediately via QRIS / Virtual Account in Portal → Billing.',
            ],
            ctaLabel: 'Pay Renewal Invoice Now',
            ctaHref: '/portal/billing',
            metadata: { invoiceNumber, retryCount: String(sub.retryCount + 1) },
            createdAt: nowIso,
          }),
        ]);
        return { renewed: 0, retryCompany: company.name };
      }

      const nextPeriodEnd = addDaysToDateWib(
        sub.currentPeriodEnd,
        sub.cycle === 'yearly' ? 365 : 30,
      );
      const paidInvoice: Invoice = {
        id: `inv-cycle-${crypto.randomUUID().slice(0, 8)}`,
        invoiceNumber,
        companyId: company.id,
        userId: owner.id,
        billedToName: company.name,
        billedToEmail: owner.email,
        type: 'renewal',
        referenceId: sub.id,
        lineItems: [
          {
            description: `${plan.name} Virtual Office — Auto-Renewal (${sub.cycle})`,
            quantity: 1,
            unitPriceIdr: basePrice,
            amountIdr: basePrice,
          },
        ],
        subtotalIdr: basePrice,
        taxIdr,
        totalIdr: basePrice + taxIdr,
        status: 'paid',
        dueDate: todayWib,
        paidAt: nowIso,
        paymentChannel: 'Xendit Recurring Auto-Debit',
        externalPaymentId: `xnd_rec_${invSeq}`,
        createdAt: nowIso,
      };
      await Promise.all([
        repos.billing.saveInvoice(paidInvoice),
        repos.subscriptions.save({
          ...sub,
          status: 'active',
          currentPeriodStart: sub.currentPeriodEnd,
          currentPeriodEnd: nextPeriodEnd,
          nextBillingDate: nextPeriodEnd,
          retryCount: 0,
          updatedAt: nowIso,
        }),
        repos.companies.save({ ...company, status: 'active' }),
      ]);
      return { renewed: 1, retryCompany: '' };
    }),
  );

  for (const r of results) {
    renewalsGenerated += r.renewed;
    if (r.retryCompany) failedRetryCompany = r.retryCompany;
  }

  revalidateAllAdminAndPortal();
  return {
    ok: true,
    message: `Billing cycle simulated: ${renewalsGenerated} paid renewals generated + 1 failed→retrying case (${failedRetryCompany || 'demo tenant'}) now visible in Portal → Billing.`,
  };
}

export async function adminSimulateIncomingMailAction(): Promise<AdminActionResult> {
  const samples = [
    {
      category: 'government_tax' as const,
      sender: 'KPP Madya Jakarta Pusat (DJP)',
      subject: 'Surat Pengukuhan Pengusaha Kena Pajak (SPPKP)',
      trackingNumber: `POS-DJP-${Math.floor(100000 + Math.random() * 899999)}`,
      envelopeVariant: 'official' as const,
    },
    {
      category: 'bank' as const,
      sender: 'Bank Mandiri Corporate Treasury',
      subject: 'Corporate Credit Card Replacement & PIN Mailer',
      trackingNumber: `MDR-${Math.floor(10000 + Math.random() * 89999)}`,
      envelopeVariant: 'bank' as const,
    },
    {
      category: 'package' as const,
      sender: 'DHL Express Singapore → Jakarta',
      subject: 'Signed Enterprise SaaS Order Form & Hardware Key',
      trackingNumber: `DHL-SG-${Math.floor(100000 + Math.random() * 899999)}`,
      envelopeVariant: 'courier' as const,
    },
  ];
  const pick = samples[Math.floor(Math.random() * samples.length)];

  return logIncomingMailAction({
    companyId: 'comp-nusantara',
    locationId: 'loc-kebon-sirih',
    ...pick,
    notes: 'Simulated via Admin Demo Controls.',
  });
}

export async function adminGenerateWeekBookingsAction(): Promise<AdminActionResult> {
  await requireAdmin();
  const repos = await getRepositories();
  const todayWib = getJakartaNowParts().dateWib;
  const [rooms, companies] = await Promise.all([
    repos.rooms.listAll(),
    repos.companies.listAll(),
  ]);

  const activeRooms = rooms.filter((r) => r.active);
  const titles = [
    'Investor Deal Closing',
    'Jakarta Expansion Planning',
    'Legal Counsel Sign-Off',
    'Architecture Design Review',
    'Q1 Partner Kickoff',
    'Executive Client Demo',
  ];

  let created = 0;
  for (let attempt = 0; attempt < 28 && created < 8; attempt += 1) {
    const dayOffset = 1 + (attempt % 6);
    const dateWib = addDaysToDateWib(todayWib, dayOffset);
    const room = activeRooms[(attempt * 3) % activeRooms.length];
    const company = companies[(attempt * 5 + 1) % companies.length];
    const owners = await repos.users.listByCompany(company.id);
    const owner = owners[0];
    if (!owner) continue;

    const startHour = 9 + (attempt % 7); // 09:00..15:00
    const startMinute = startHour * 60;
    const endMinute = startMinute + (attempt % 2 === 0 ? 120 : 60);

    const existing = await repos.bookings.listByRoomAndDate(room.id, dateWib);
    const conflict = existing.some(
      (b) =>
        (b.status === 'confirmed' || b.status === 'checked_in') &&
        startMinute < b.endMinute &&
        endMinute > b.startMinute,
    );
    if (conflict) continue;

    const seq = await repos.billing.nextInvoiceSequence();
    const hours = (endMinute - startMinute) / 60;
    const sub = Math.round(room.memberHourlyRateIdr * hours);
    const tax = Math.round(sub * PPN_RATE);
    const nowIso = new Date().toISOString();

    const booking: Booking = {
      id: `bk-sim-${crypto.randomUUID().slice(0, 8)}`,
      bookingCode: buildBookingCode(seq),
      roomId: room.id,
      locationId: room.locationId,
      companyId: company.id,
      userId: owner.id,
      bookerName: owner.name,
      bookerEmail: owner.email,
      dateWib,
      startMinute,
      endMinute,
      durationMinutes: endMinute - startMinute,
      title: titles[attempt % titles.length],
      attendees: Math.min(room.capacity, 4),
      guestEmails: [],
      addOns: [],
      quotaHoursApplied: 0,
      subtotalIdr: sub,
      memberDiscountIdr: Math.round((room.hourlyRateIdr - room.memberHourlyRateIdr) * hours),
      quotaDiscountIdr: 0,
      taxIdr: tax,
      totalIdr: sub + tax,
      status: 'confirmed',
      invoiceId: null,
      holdId: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await repos.bookings.save(booking);
    created += 1;
  }

  revalidateAllAdminAndPortal();
  return {
    ok: true,
    message: `Generated ${created} fresh non-overlapping room bookings for the coming week.`,
  };
}

