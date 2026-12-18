import type { Metadata } from 'next';
import Link from 'next/link';
import { getAppConfig } from '@/server/config';
import { DemoBanner } from '@/components/layout/demo-banner';
import { BrandLogo } from '@/components/layout/brand-logo';
import { LoginFormClient } from '@/components/auth/login-form-client';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to your MeetingLab Tenant Portal or Admin Operations Console.',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reset?: string }>;
}) {
  const query = await searchParams;
  const config = getAppConfig();

  return (
    <div className="flex min-h-screen flex-col bg-cloud-50">
      <DemoBanner enabled={config.demoMode} />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
        <div className="mb-6 text-center">
          <Link href="/" className="inline-block">
            <BrandLogo dark={false} />
          </Link>
          <h1 className="mt-4 text-h2 text-navy-900">Sign in to MeetingLab</h1>
          <p className="mt-1 text-sm text-slate-500">
            One login for your Jakarta address, meeting rooms, and digital mailroom.
          </p>
        </div>
        <LoginFormClient
          nextPath={query.next}
          demoMode={config.demoMode}
          resetSuccess={query.reset === '1'}
        />
      </main>
    </div>
  );
}

