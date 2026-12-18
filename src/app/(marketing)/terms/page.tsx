import type { Metadata } from 'next';
import { Badge } from '@/components/ui/badge';

export const metadata: Metadata = {
  title: 'Terms of Service (Demo)',
  description: 'Demo terms of service placeholder for the MeetingLab Central Jakarta showcase.',
};

export default function TermsPage() {
  return (
    <div className="bg-cloud-50 py-14 sm:py-20">
      <div className="mx-auto max-w-3xl rounded-[22px] border border-neutral-200 bg-neutral-0 p-7 sm:p-10">
        <Badge variant="signal">DEMO LEGAL PLACEHOLDER</Badge>
        <h1 className="mt-4 text-h2 text-navy-900">Terms of Service</h1>
        <p className="mt-2 font-lab text-xs text-slate-500">
          Effective Date: December 2026 · Demo Environment Only
        </p>

        <div className="mt-6 space-y-5 text-sm leading-relaxed text-slate-500">
          <p>
            <strong className="text-navy-900">1. Demonstration Purpose:</strong> MeetingLab is a
            product showcase demonstrating Virtual Office subscriptions, hourly meeting room
            reservations, Xendit billing integration, and digital mailroom workflows for Central
            Jakarta workspaces. No real legal obligations, physical office leases, or real monetary
            charges occur in demo mode.
          </p>
          <p>
            <strong className="text-navy-900">2. Room Reservations & Cancellations:</strong> In
            production deployments, rooms are booked in 30-minute WIB increments with a 1-hour
            minimum. Checkout holds lock selected slots for 10 minutes. Cancellations made at least
            24 hours prior to meeting start are refunded or restored to monthly plan quota.
          </p>
          <p>
            <strong className="text-navy-900">3. Virtual Office & Mail Handling:</strong> Business
            address usage, domicile confirmation letters, and mail scanning/forwarding services are
            subject to Indonesian KYB verification (Akta, NIB, NPWP, Director KTP) in live
            deployments.
          </p>
          <p>
            <strong className="text-navy-900">4. Nightly Data Reset:</strong> All demo records,
            test accounts, mock payments, and logged mail items reset automatically at 03:00 WIB.
          </p>
        </div>
      </div>
    </div>
  );
}

