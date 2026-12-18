export type PaymentMode = 'mock' | 'xendit_test';

export interface AppConfig {
  appUrl: string;
  demoMode: boolean;
  paymentMode: PaymentMode;
  redisUrl: string | null;
  redisToken: string | null;
  useRedis: boolean;
  blobToken: string | null;
  useVercelBlob: boolean;
  xenditSecretKey: string | null;
  xenditCallbackToken: string;
  sessionSecret: string;
  cronSecret: string;
}

export function getAppConfig(): AppConfig {
  const redisUrl =
    process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || null;
  const redisToken =
    process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || null;

  const blobToken = process.env.BLOB_READ_WRITE_TOKEN || null;

  const rawPaymentMode = process.env.PAYMENT_MODE;
  const paymentMode: PaymentMode =
    rawPaymentMode === 'xendit_test' && Boolean(process.env.XENDIT_SECRET_KEY)
      ? 'xendit_test'
      : 'mock';

  const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  const resolvedAppUrl =
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (vercelUrl ? `https://${vercelUrl}` : 'http://localhost:3000');

  return {
    appUrl: resolvedAppUrl.replace(/\/+$/, ''),
    demoMode: process.env.DEMO_MODE !== 'false',
    paymentMode,
    redisUrl,
    redisToken,
    useRedis: Boolean(redisUrl && redisToken),
    blobToken,
    useVercelBlob: Boolean(blobToken),
    xenditSecretKey: process.env.XENDIT_SECRET_KEY || null,
    xenditCallbackToken:
      process.env.XENDIT_CALLBACK_TOKEN || 'meetinglab-demo-callback-token',
    sessionSecret:
      process.env.SESSION_SECRET || 'meetinglab-dev-session-secret-change-in-production',
    cronSecret:
      process.env.CRON_SECRET || 'meetinglab-dev-cron-secret-change-in-production',
  };
}

