import { NextResponse, type NextRequest } from 'next/server';
import { getPaymentProvider } from '@/server/payments';
import { processPaymentWebhookEvent } from '@/server/payments/webhook-processor';
import { getRepositories } from '@/server/repositories';

export async function POST(request: NextRequest) {
  const provider = getPaymentProvider();
  const callbackToken = request.headers.get('x-callback-token');

  if (!callbackToken) {
    return NextResponse.json({ error: 'Missing x-callback-token header' }, { status: 401 });
  }

  if (!provider.verifyWebhook(callbackToken)) {
    return NextResponse.json({ error: 'Invalid x-callback-token' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const event = provider.parseWebhook(body);
  const repos = await getRepositories();
  const result = await processPaymentWebhookEvent(repos, event);

  return NextResponse.json(
    {
      received: true,
      eventId: event.eventId,
      type: event.type,
      ...result,
    },
    { status: 200 },
  );
}

