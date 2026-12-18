'use server';

import crypto from 'node:crypto';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { DEMO_ADMIN_EMAIL, DEMO_TENANT_EMAIL } from '@/domain/constants';
import {
  loginInputSchema,
  registerInputSchema,
  type Company,
  type User,
} from '@/domain/schemas';
import { hashPassword, verifyPassword } from '@/server/auth/password';
import { checkRateLimit } from '@/server/auth/ratelimit';
import { createRotatedSession, destroyCurrentSession } from '@/server/auth/session';
import { getAppConfig } from '@/server/config';
import { getRepositories } from '@/server/repositories';

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  redirectTo?: string;
}

export async function loginAction(
  rawInput: unknown,
  nextPath?: string,
): Promise<AuthActionResult> {
  const parsed = loginInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Enter a valid email and password.',
    };
  }

  const email = parsed.data.email.trim().toLowerCase();
  const rl = await checkRateLimit('auth', `login:${email}`);
  if (!rl.allowed) {
    return { ok: false, error: 'Too many login attempts. Please wait a minute.' };
  }

  const repos = await getRepositories();
  const user = await repos.users.findByEmail(email);
  if (!user) {
    return { ok: false, error: 'Invalid email or password.' };
  }

  const valid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!valid) {
    return { ok: false, error: 'Invalid email or password.' };
  }

  await createRotatedSession(user);
  const safeNext =
    nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//')
      ? nextPath
      : user.role === 'admin'
        ? '/admin'
        : '/portal';

  return { ok: true, redirectTo: safeNext };
}

export async function demoQuickLoginAction(
  persona: 'tenant' | 'admin',
  nextPath?: string,
): Promise<AuthActionResult> {
  if (!getAppConfig().demoMode) {
    return { ok: false, error: 'Demo quick login is disabled.' };
  }

  const repos = await getRepositories();
  const targetEmail = persona === 'admin' ? DEMO_ADMIN_EMAIL : DEMO_TENANT_EMAIL;
  const user = await repos.users.findByEmail(targetEmail);
  if (!user) {
    return { ok: false, error: 'Demo user not found. Try resetting demo data.' };
  }

  await createRotatedSession(user);
  const safeNext =
    nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//')
      ? nextPath
      : persona === 'admin'
        ? '/admin'
        : '/portal';

  return { ok: true, redirectTo: safeNext };
}

export async function registerAction(rawInput: unknown): Promise<AuthActionResult> {
  const parsed = registerInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please review the highlighted fields.',
    };
  }

  const input = parsed.data;
  const email = input.email.trim().toLowerCase();
  const rl = await checkRateLimit('auth', `register:${email}`);
  if (!rl.allowed) {
    return { ok: false, error: 'Too many registration attempts. Please try again shortly.' };
  }

  const repos = await getRepositories();
  const existing = await repos.users.findByEmail(email);
  if (existing) {
    return { ok: false, error: 'An account with this email already exists. Please sign in.' };
  }

  const nowIso = new Date().toISOString();
  const companyId = `comp-${crypto.randomUUID().slice(0, 8)}`;
  const userId = `user-${crypto.randomUUID().slice(0, 8)}`;
  const passwordHash = await hashPassword(input.password);

  const company: Company = {
    id: companyId,
    name: input.companyName.trim(),
    npwp: input.npwp?.trim() ?? '',
    industry: input.industry.trim(),
    addressLocationId: input.addressLocationId,
    planId: null,
    subscriptionId: null,
    status: 'guest',
    domicileNumber: `ML-DOM-JP-2026-${Math.floor(1000 + Math.random() * 8999)}`,
    createdAt: nowIso,
  };

  const user: User = {
    id: userId,
    email,
    passwordHash,
    name: input.name.trim(),
    phone: input.phone.trim(),
    role: 'tenant_owner',
    companyId,
    permissions: { canBookRooms: true, canManageBilling: true },
    notificationPrefs: {
      emailOnMailArrival: true,
      emailOnBookingConfirm: true,
      emailOnInvoice: true,
      whatsappAlerts: false,
    },
    createdAt: nowIso,
  };

  await repos.companies.save(company);
  await repos.users.save(user);
  await createRotatedSession(user);

  await repos.notifications.add({
    id: `notif-${crypto.randomUUID().slice(0, 8)}`,
    userId,
    type: 'system',
    title: `Welcome to MeetingLab, ${user.name}!`,
    body:
      input.selectedPlanId === 'guest'
        ? 'Your Guest pay-per-booking account is ready. Upgrade to a Virtual Office plan anytime.'
        : 'Complete checkout to activate your Central Jakarta Virtual Office address and meeting quota.',
    href: '/portal',
    read: false,
    createdAt: nowIso,
  });

  revalidatePath('/admin/tenants');

  if (input.selectedPlanId !== 'guest') {
    return {
      ok: true,
      redirectTo: `/checkout/plan/${input.selectedPlanId}?cycle=${input.billingCycle}`,
    };
  }

  return { ok: true, redirectTo: '/portal' };
}

export async function logoutAction(): Promise<void> {
  await destroyCurrentSession();
  redirect('/');
}

const forgotSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
});

export async function requestPasswordResetAction(rawInput: unknown): Promise<AuthActionResult> {
  const parsed = forgotSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid email.' };
  }

  const email = parsed.data.email.trim().toLowerCase();
  const rl = await checkRateLimit('auth', `forgot:${email}`);
  if (!rl.allowed) {
    return { ok: false, error: 'Too many reset requests. Please wait a minute.' };
  }

  const repos = await getRepositories();
  const user = await repos.users.findByEmail(email);

  if (user) {
    const token = crypto.randomBytes(24).toString('hex');
    await repos.sessions.savePasswordResetToken(token, user.id, 1800);
    await repos.outbox.push({
      id: `email-${crypto.randomUUID().slice(0, 8)}`,
      to: user.email,
      subject: '[MeetingLab Security] Reset your MeetingLab password',
      template: 'password_reset',
      previewText: 'Click the secure link inside to choose a new password (valid for 30 minutes).',
      bodyLines: [
        `Hi ${user.name},`,
        'We received a password reset request for your MeetingLab account.',
        `Reset link: /reset-password?token=${token}`,
        'Because this is a demo environment, the link is delivered here in the Demo Inbox instead of SMTP email.',
      ],
      ctaLabel: 'Reset Password Now',
      ctaHref: `/reset-password?token=${token}`,
      metadata: { expiresIn: '30 minutes' },
      createdAt: new Date().toISOString(),
    });
  }

  return { ok: true };
}

const resetSchema = z.object({
  token: z.string().min(8, 'Missing or invalid reset token.'),
  password: z.string().min(8, 'New password must be at least 8 characters.'),
});

export async function completePasswordResetAction(rawInput: unknown): Promise<AuthActionResult> {
  const parsed = resetSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input.' };
  }

  const repos = await getRepositories();
  const userId = await repos.sessions.consumePasswordResetToken(parsed.data.token);
  if (!userId) {
    return { ok: false, error: 'This reset link is invalid or has expired.' };
  }

  const user = await repos.users.findById(userId);
  if (!user) {
    return { ok: false, error: 'Account not found.' };
  }

  const newHash = await hashPassword(parsed.data.password);
  await repos.users.save({ ...user, passwordHash: newHash });
  return { ok: true, redirectTo: '/login?reset=1' };
}

