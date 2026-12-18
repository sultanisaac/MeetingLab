import { NextResponse } from 'next/server';
import { getRepositories } from '@/server/repositories';

export async function GET() {
  const repos = await getRepositories();
  const emails = await repos.outbox.listRecent(40);
  return NextResponse.json({ emails });
}

