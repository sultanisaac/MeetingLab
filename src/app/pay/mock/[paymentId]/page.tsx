import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { getAppConfig } from '@/server/config';
import { getRepositories } from '@/server/repositories';
import { DemoBanner } from '@/components/layout/demo-banner';
import { BrandLogo } from '@/components/layout/brand-logo';
import { MockXenditSimulator } from '@/components/payments/mock-xendit-simulator';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Xendit Test Simulator (Demo)',
};

export const dynamic = 'force-dynamic';

export default async function MockPaymentPage({
  params,
}: {
  params: Promise<{ paymentId: string }>;
}) {
  const { paymentId } = await params;
  const [config, repos] = await Promise.all([
    Promise.resolve(getAppConfig()),
    getRepositories(),
  ]);

  const session = await repos.billing.getMockPayment(paymentId);
  if (!session) notFound();

  const qrisPayload = `00020101021226580014ID.MEETINGLAB.DEMO0215${session.invoiceNumber}5303360540${session.amountIdr}5802ID5910MEETINGLAB6013JAKARTA PUSAT6304DEMO`;
  const qrisDataUrl = await QRCode.toDataURL(qrisPayload, {
    width: 220,
    margin: 1,
    color: { dark: '#0D1318', light: '#FFFFFF' },
  });

  return (
    <div className="flex min-h-screen flex-col bg-cloud-50">
      <DemoBanner enabled={config.demoMode} />
      <header className="border-b border-line-400/50 bg-navy-950 px-4 py-3.5 text-neutral-0 sm:px-6">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <Link href="/">
            <BrandLogo dark />
          </Link>
          <span className="font-lab text-xs text-signal-500">SECURE TEST CHECKOUT</span>
        </div>
      </header>
      <main className="flex-1">
        <MockXenditSimulator session={session} qrisDataUrl={qrisDataUrl} />
      </main>
    </div>
  );
}

