'use client';

import * as React from 'react';
import Link from 'next/link';
import { Bell, Calendar, FileText, Mail, ArrowRight, Plus } from 'lucide-react';
import { MailDropBadge } from '@/components/motion/blueprint-signal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const SAMPLE_MAILS = [
  {
    sender: 'KPP Pratama Menteng Satu (DJP)',
    subject: 'Surat Himbauan SPT Tahunan Badan',
    status: 'Arrived · 2m ago',
  },
  {
    sender: 'Bank Central Asia (BCA Corporate)',
    subject: 'KeyBCA Token & Monthly Giro Statement',
    status: 'Scan Ready',
  },
  {
    sender: 'DHL Express Indonesia',
    subject: 'Signed Partner Agreement (Singapore)',
    status: 'Forwarded via GoSend',
  },
];

export function PortalPreviewMock() {
  const [mailCount, setMailCount] = React.useState(2);

  return (
    <div className="overflow-hidden rounded-[24px] border border-line-400/70 bg-navy-950 text-neutral-0 shadow-[var(--shadow-floating)]">
      {/* Window Chrome */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-400/40 bg-navy-900 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-danger/80" />
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-signal-500" />
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-success" />
          <span className="ml-2 truncate font-lab text-xs text-neutral-300">
            app.meetinglab.id/portal — PT Nusantara Kreatif Digital
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMailCount((c) => c + 1)}
          className="inline-flex items-center gap-1.5 rounded-full border border-signal-500/40 bg-signal-500/15 px-3 py-1 font-lab text-[11px] font-semibold text-signal-500 transition-colors hover:bg-signal-500 hover:text-ink cursor-pointer"
        >
          <Plus className="h-3 w-3" />
          Trigger mail drop
        </button>
      </div>

      {/* Portal Grid Mock */}
      <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-12">
        {/* Left: Quota Ring & Plan Card */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-[18px] border border-line-400/50 bg-navy-800 p-4">
            <div className="flex items-center justify-between">
              <span className="font-lab text-[11px] uppercase tracking-wider text-neutral-300">
                BUSINESS PLAN · ACTIVE
              </span>
              <Badge variant="signalDark">Kebon Sirih L9</Badge>
            </div>
            <div className="mt-4 flex items-center gap-4">
              {/* SVG Quota Ring */}
              <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
                <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
                  <circle
                    cx="40"
                    cy="40"
                    r="32"
                    fill="none"
                    stroke="#325B71"
                    strokeWidth="7"
                  />
                  <circle
                    cx="40"
                    cy="40"
                    r="32"
                    fill="none"
                    stroke="#FDC417"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * 32}`}
                    strokeDashoffset={`${2 * Math.PI * 32 * (1 - 4.5 / 8)}`}
                  />
                </svg>
                <span className="absolute font-lab text-sm font-bold text-signal-500">
                  56%
                </span>
              </div>
              <div>
                <p className="text-sm font-bold text-neutral-0">4.5 of 8 h used</p>
                <p className="mt-0.5 text-xs text-neutral-300">
                  3.5 h remaining this month · extra hours 20% off.
                </p>
              </div>
            </div>
          </div>

          <MailDropBadge count={mailCount} label="Digital Mailroom Signal" dark className="w-full" />
        </div>

        {/* Right: Live Mail & Upcoming Bookings */}
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-[18px] border border-line-400/50 bg-navy-800 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-signal-500">
                <Mail className="h-3.5 w-3.5" />
                Latest Incoming Mail
              </span>
              <span className="inline-flex items-center gap-1 font-lab text-[11px] text-neutral-300">
                <Bell className="h-3 w-3 text-signal-500" />
                {mailCount} unread
              </span>
            </div>
            <div className="space-y-2.5">
              {SAMPLE_MAILS.map((m) => (
                <div
                  key={m.subject}
                  className="flex items-center justify-between gap-3 rounded-[12px] border border-line-400/40 bg-navy-900/75 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-neutral-0">{m.sender}</p>
                    <p className="truncate text-[11px] text-neutral-300">{m.subject}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-signal-500/15 px-2.5 py-0.5 font-lab text-[10px] font-semibold text-signal-500">
                    {m.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-line-400/50 bg-navy-700/70 px-4 py-3 text-xs">
            <div className="flex items-center gap-4 text-neutral-200">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-signal-500" />
                Next: Boardroom B · 14:00 WIB
              </span>
              <span className="hidden items-center gap-1.5 sm:inline-flex">
                <FileText className="h-3.5 w-3.5 text-signal-500" />
                Domicile PDF ready
              </span>
            </div>
            <Button asChild size="sm">
              <Link href="/login">
                Explore live portal
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

