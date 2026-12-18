import type { Metadata } from 'next';
import { Badge } from '@/components/ui/badge';

export const metadata: Metadata = {
  title: 'Privacy Policy (Demo)',
  description: 'Demo privacy policy placeholder for the MeetingLab Central Jakarta showcase.',
};

export default function PrivacyPage() {
  return (
    <div className="bg-cloud-50 py-14 sm:py-20">
      <div className="mx-auto max-w-3xl rounded-[22px] border border-neutral-200 bg-neutral-0 p-7 sm:p-10">
        <Badge variant="signal">DEMO LEGAL PLACEHOLDER</Badge>
        <h1 className="mt-4 text-h2 text-navy-900">Privacy Policy</h1>
        <p className="mt-2 font-lab text-xs text-slate-500">
          Updated: December 2026 · Demo Environment Only
        </p>

        <div className="mt-6 space-y-5 text-sm leading-relaxed text-slate-500">
          <p>
            <strong className="text-navy-900">1. Demo Data Handling:</strong> This MeetingLab
            instance operates exclusively as an interactive demo. Please do not enter sensitive
            personal identity numbers, real NPWP tax documents, or live payment card credentials.
          </p>
          <p>
            <strong className="text-navy-900">2. Outbound Email Simulation:</strong> Demo emails
            (booking confirmations, receipts, mail alerts, password resets, and team invitations)
            are captured inside the in-app Demo Inbox rather than transmitted to external SMTP
            servers.
          </p>
          <p>
            <strong className="text-navy-900">3. Cookies & Sessions:</strong> An essential
            httpOnly session cookie (`ml_session`) is used solely to authenticate demo portal and
            admin console sessions.
          </p>
          <p>
            <strong className="text-navy-900">4. Retention:</strong> Demo data resets nightly at
            03:00 WIB or on demand via Admin → Demo Controls.
          </p>
        </div>
      </div>
    </div>
  );
}

