'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { contactLeadInputSchema, type Lead } from '@/domain/schemas';
import { checkRateLimit } from '@/server/auth/ratelimit';
import { getRepositories } from '@/server/repositories';

export interface SubmitLeadResult {
  ok: boolean;
  error?: string;
  leadId?: string;
}

export async function submitLeadAction(rawInput: unknown): Promise<SubmitLeadResult> {
  const parsed = contactLeadInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please review the highlighted form fields.',
    };
  }

  const rl = await checkRateLimit('form', `lead:${parsed.data.email.toLowerCase()}`);
  if (!rl.allowed) {
    return { ok: false, error: 'Too many requests. Please wait a minute and try again.' };
  }

  const repos = await getRepositories();
  const lead: Lead = {
    id: `lead-${crypto.randomUUID().slice(0, 8)}`,
    name: parsed.data.name.trim(),
    email: parsed.data.email.trim().toLowerCase(),
    phone: parsed.data.phone.trim(),
    companyName: parsed.data.companyName.trim(),
    preferredLocationId: parsed.data.preferredLocationId || undefined,
    interest: parsed.data.interest,
    preferredTourDate: parsed.data.preferredTourDate || undefined,
    message: parsed.data.message?.trim() ?? '',
    status: 'new',
    createdAt: new Date().toISOString(),
  };

  await repos.leads.save(lead);
  await repos.outbox.push({
    id: `email-${crypto.randomUUID().slice(0, 8)}`,
    to: lead.email,
    subject: `[MeetingLab Jakarta] Tour & Inquiry Received — ${lead.companyName}`,
    template: 'booking_confirmation',
    previewText: 'Our Central Jakarta workspace team received your inquiry and will respond within 1 business hour.',
    bodyLines: [
      `Hi ${lead.name},`,
      `Thank you for contacting MeetingLab regarding ${lead.companyName}.`,
      `Interest: ${lead.interest.replace('_', ' ')}`,
      lead.preferredTourDate
        ? `Requested tour date: ${lead.preferredTourDate}`
        : 'Our concierge will reach out shortly to schedule your walkthrough.',
    ],
    ctaLabel: 'Browse Meeting Rooms',
    ctaHref: '/rooms',
    metadata: { leadId: lead.id },
    createdAt: new Date().toISOString(),
  });

  revalidatePath('/admin/leads');
  return { ok: true, leadId: lead.id };
}

