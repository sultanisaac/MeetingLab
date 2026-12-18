import * as React from 'react';
import { DemoBanner } from '@/components/layout/demo-banner';
import { MarketingHeader } from '@/components/layout/marketing-header';
import { MarketingFooter } from '@/components/layout/marketing-footer';
import { getAppConfig } from '@/server/config';
import { getCurrentAuth } from '@/server/auth/session';

export default async function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const config = getAppConfig();
  const auth = await getCurrentAuth();
  const userSummary = auth
    ? { name: auth.user.name, role: auth.user.role }
    : null;

  return (
    <div className="flex min-h-screen flex-col">
      <DemoBanner enabled={config.demoMode} />
      <MarketingHeader userSummary={userSummary} />
      <main className="flex-1">{children}</main>
      <MarketingFooter />
    </div>
  );
}

