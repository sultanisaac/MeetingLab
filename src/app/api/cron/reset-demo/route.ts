import { NextResponse, type NextRequest } from 'next/server';
import { getAppConfig } from '@/server/config';
import { timingSafeCompareToken } from '@/server/payments/mock-xendit';
import { getRepositories } from '@/server/repositories';
import { resetAndSeedStore } from '@/server/seed/reset';

export const maxDuration = 60;

async function handleReset(request: NextRequest) {
  const { cronSecret } = getAppConfig();
  const authHeader = request.headers.get('authorization');
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
  const headerSecret = request.headers.get('x-cron-secret') ?? bearer;

  if (!timingSafeCompareToken(headerSecret, cronSecret)) {
    return NextResponse.json({ error: 'Unauthorized cron call' }, { status: 401 });
  }

  const repos = await getRepositories({ skipAutoSeed: true });
  const summary = await resetAndSeedStore(repos);
  return NextResponse.json({ ok: true, resetAt: new Date().toISOString(), summary });
}

export async function GET(request: NextRequest) {
  return handleReset(request);
}

export async function POST(request: NextRequest) {
  return handleReset(request);
}

