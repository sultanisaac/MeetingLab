import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE_NAME, SESSION_TTL_SECONDS } from '@/domain/constants';
import type { Company, SessionRecord, User } from '@/domain/schemas';
import { getRepositories } from '@/server/repositories';
import { signSessionCookie, verifySessionCookie } from './cookie';

export interface AuthContext {
  session: SessionRecord;
  user: User;
  company: Company | null;
}

/**
 * Creates a fresh session (rotating out any prior session cookie token) and persists it in Redis/Memory.
 */
export async function createRotatedSession(user: User): Promise<SessionRecord> {
  const repos = await getRepositories();
  const cookieStore = await cookies();

  // Revoke previous session token if present (session rotation on login)
  const existingCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (existingCookie) {
    const parsed = await verifySessionCookie(existingCookie);
    if (parsed?.token) {
      await repos.sessions.delete(parsed.token);
    }
  }

  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  const expiresAtMs = now + SESSION_TTL_SECONDS * 1000;
  const session: SessionRecord = {
    token,
    userId: user.id,
    role: user.role,
    companyId: user.companyId,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(expiresAtMs).toISOString(),
  };

  await repos.sessions.create(session, SESSION_TTL_SECONDS);

  const signed = await signSessionCookie({
    token: session.token,
    userId: session.userId,
    role: session.role,
    companyId: session.companyId,
    exp: expiresAtMs,
  });

  cookieStore.set(SESSION_COOKIE_NAME, signed, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });

  return session;
}

export async function destroyCurrentSession(): Promise<void> {
  const repos = await getRepositories();
  const cookieStore = await cookies();
  const existingCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (existingCookie) {
    const parsed = await verifySessionCookie(existingCookie);
    if (parsed?.token) {
      await repos.sessions.delete(parsed.token);
    }
  }

  cookieStore.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

/**
 * Resolves the currently authenticated user & company from the httpOnly cookie + repository session store.
 */
export async function getCurrentAuth(): Promise<AuthContext | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const verified = await verifySessionCookie(raw);
  if (!verified) return null;

  const repos = await getRepositories();
  let session = await repos.sessions.get(verified.token);

  // In zero-config memory mode, if the server hot-reloaded or demo reset cleared sessions,
  // validate the user exists and restore the session smoothly if signed cookie is valid.
  if (!session && repos.backend === 'memory') {
    const user = await repos.users.findById(verified.userId);
    if (!user) return null;
    session = {
      token: verified.token,
      userId: user.id,
      role: user.role,
      companyId: user.companyId,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(verified.exp).toISOString(),
    };
    const remainingSec = Math.max(60, Math.floor((verified.exp - Date.now()) / 1000));
    await repos.sessions.create(session, remainingSec);
  }

  if (!session) return null;

  const user = await repos.users.findById(session.userId);
  if (!user) return null;

  const company = user.companyId ? await repos.companies.findById(user.companyId) : null;
  return { session, user, company };
}

export async function requireAuth(nextPath = '/portal'): Promise<AuthContext> {
  const auth = await getCurrentAuth();
  if (!auth) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return auth;
}

export async function requireTenant(nextPath = '/portal'): Promise<AuthContext> {
  const auth = await requireAuth(nextPath);
  if (auth.user.role === 'admin') {
    // Admins can also preview portal or jump to admin; allow tenant & admin when explicitly inspecting,
    // except keep tenant portal scoped cleanly when company exists.
    return auth;
  }
  return auth;
}

export async function requireAdmin(): Promise<AuthContext> {
  const auth = await requireAuth('/admin');
  if (auth.user.role !== 'admin') {
    redirect('/portal');
  }
  return auth;
}

