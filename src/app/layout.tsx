import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { Providers } from '@/components/providers';
import { DemoInboxFloating } from '@/components/layout/demo-inbox-floating';
import { getAppConfig } from '@/server/config';
import './globals.css';

const plusJakartaSans = localFont({
  src: './fonts/plus-jakarta-sans-latin-wght-normal.woff2',
  weight: '400 800',
  variable: '--font-plus-jakarta-sans',
  display: 'swap',
});

const geistMono = localFont({
  src: './fonts/geist-mono-latin-wght-normal.woff2',
  weight: '400 700',
  variable: '--font-geist-mono',
  display: 'swap',
});

export function generateMetadata(): Metadata {
  const { appUrl } = getAppConfig();
  return {
    metadataBase: new URL(appUrl),
    title: {
      default: 'MeetingLab — Virtual Office & Meeting Rooms in Central Jakarta',
      template: '%s | MeetingLab Jakarta',
    },
    description:
      'Your Jakarta address. Your meeting room. One login. Choose a Central Jakarta Virtual Office plan, book hourly meeting rooms in WIB, pay with Xendit, and manage mail in one tenant portal.',
    keywords: [
      'Virtual Office Jakarta Pusat',
      'Meeting Room Central Jakarta',
      'Menteng Virtual Office',
      'Kebon Sirih Meeting Room',
      'Thamrin Boardroom',
      'MeetingLab',
    ],
    openGraph: {
      type: 'website',
      locale: 'en_US',
      siteName: 'MeetingLab',
      title: 'MeetingLab — Your Jakarta Address & Meeting Room in One Login',
      description:
        'Precision-built Virtual Offices and hourly meeting rooms across Menteng, Kebon Sirih, and Thamrin.',
    },
    twitter: {
      card: 'summary_large_image',
      title: 'MeetingLab — Central Jakarta Virtual Office & Meeting Rooms',
      description:
        'Book hourly meeting rooms in WIB, automate Xendit billing, and track mail from one portal.',
    },
  };
}

export const viewport: Viewport = {
  themeColor: '#1F3947',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { demoMode } = getAppConfig();
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-cloud-50 font-sans text-navy-900 antialiased selection:bg-signal-500 selection:text-ink">
        <Providers>
          {children}
          <DemoInboxFloating enabled={demoMode} />
        </Providers>
      </body>
    </html>
  );
}
