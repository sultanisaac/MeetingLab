'use client';

import * as React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { Inbox, X, RefreshCw, ArrowUpRight, ArrowLeft, Mail } from 'lucide-react';
import { formatIsoToWib } from '@/domain/format';
import type { DemoEmail } from '@/domain/schemas';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function DemoInboxFloating({ enabled }: { enabled: boolean }) {
  const [open, setOpen] = React.useState(false);
  const [emails, setEmails] = React.useState<DemoEmail[]>([]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [mobileReading, setMobileReading] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  const loadEmails = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/demo/outbox', { cache: 'no-store' });
      const data = (await res.json()) as { emails?: DemoEmail[] };
      if (data.emails) {
        setEmails(data.emails);
        setSelectedId((prev) => prev ?? data.emails?.[0]?.id ?? null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const handleOpen = () => {
    setOpen(true);
    setMobileReading(false);
    void loadEmails();
  };

  if (!enabled) return null;

  const selected = emails.find((e) => e.id === selectedId) ?? emails[0] ?? null;

  return (
    <div className="no-print">
      {/* Floating Launcher Pill */}
      <button
        type="button"
        onClick={handleOpen}
        data-testid="demo-inbox-trigger"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full border border-signal-500/70 bg-navy-950 px-4 py-2.5 text-xs font-bold text-neutral-0 shadow-[var(--shadow-floating)] transition-transform hover:scale-[1.03] cursor-pointer"
      >
        <Inbox className="h-4 w-4 text-signal-500" />
        <span>Demo Inbox</span>
        {emails.length > 0 ? (
          <span className="rounded-full bg-signal-500 px-1.5 py-0.5 font-lab text-[10px] font-extrabold text-ink">
            {emails.length}
          </span>
        ) : null}
      </button>

      {/* Slide-over Inbox Drawer */}
      <AnimatePresence>
        {open ? (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              aria-label="MeetingLab Demo Inbox"
              className="fixed bottom-0 right-0 top-0 z-50 flex w-full max-w-2xl flex-col border-l border-line-400/60 bg-cloud-50 shadow-[var(--shadow-modal)]"
            >
              <div className="flex items-center justify-between border-b border-line-400/40 bg-navy-950 px-5 py-4 text-neutral-0">
                <div className="flex items-center gap-2.5">
                  <Inbox className="h-5 w-5 text-signal-500" />
                  <div>
                    <h2 className="text-sm font-bold">MeetingLab Demo Inbox</h2>
                    <p className="text-[11px] text-neutral-300">
                      Captured transactional emails (confirmations, invoices, mail alerts, resets,
                      invites)
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void loadEmails()}
                    aria-label="Refresh Demo Inbox"
                    className="rounded-[8px] border border-line-400/60 p-1.5 text-neutral-200 hover:bg-navy-800 cursor-pointer"
                  >
                    <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close Demo Inbox"
                    className="rounded-[8px] p-1.5 text-neutral-300 hover:bg-navy-800 hover:text-neutral-0 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid flex-1 overflow-hidden sm:grid-cols-12">
                {/* Email List (full screen on mobile until user taps an email) */}
                <div
                  className={`overflow-y-auto border-neutral-200 bg-neutral-0 sm:col-span-5 sm:block sm:border-r ${
                    mobileReading ? 'hidden' : 'block'
                  }`}
                >
                  {emails.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500">
                      No captured emails yet. Trigger a booking, mail log, or password reset.
                    </div>
                  ) : (
                    <div className="divide-y divide-neutral-200">
                      {emails.map((email) => {
                        const active = selected?.id === email.id;
                        return (
                          <button
                            key={email.id}
                            type="button"
                            onClick={() => {
                              setSelectedId(email.id);
                              setMobileReading(true);
                            }}
                            className={`w-full p-3.5 text-left transition-colors cursor-pointer ${
                              active ? 'bg-signal-100/70' : 'hover:bg-cloud-50'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate font-lab text-[10px] font-bold uppercase text-steel-600">
                                {email.template.replace('_', ' ')}
                              </span>
                              <span className="shrink-0 font-lab text-[10px] text-neutral-500">
                                {formatIsoToWib(email.createdAt, true)}
                              </span>
                            </div>
                            <p className="mt-1 line-clamp-1 text-xs font-bold text-navy-900">
                              {email.subject}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-slate-500">
                              To: {email.to}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Email Preview Pane (full screen with Back button on mobile) */}
                <div
                  className={`overflow-y-auto p-4 sm:col-span-7 sm:block sm:p-5 ${
                    mobileReading ? 'block' : 'hidden'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setMobileReading(false)}
                    className="mb-3 inline-flex items-center gap-1.5 rounded-[8px] border border-neutral-200 bg-neutral-0 px-3 py-1.5 text-xs font-bold text-navy-900 sm:hidden cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 text-steel-600" />
                    Back to inbox
                  </button>
                  {selected ? (
                    <div className="rounded-[18px] border border-neutral-200 bg-neutral-0 p-5">
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-navy-900 text-signal-500">
                          <Mail className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <Badge variant="signal" className="text-[10px]">
                            {selected.template.replace('_', ' ')}
                          </Badge>
                          <p className="mt-0.5 truncate font-lab text-[11px] text-slate-500">
                            To: {selected.to}
                          </p>
                        </div>
                      </div>

                      <h3 className="mt-4 text-base font-bold text-navy-900">{selected.subject}</h3>
                      <p className="mt-1 font-lab text-[11px] text-neutral-500">
                        Sent {formatIsoToWib(selected.createdAt)} WIB
                      </p>

                      <div className="mt-4 space-y-2.5 border-y border-neutral-200 py-4 text-sm leading-relaxed text-navy-900">
                        {selected.bodyLines.map((line, i) => (
                          <p key={i}>{line}</p>
                        ))}
                      </div>

                      {selected.ctaHref && selected.ctaLabel ? (
                        <div className="mt-4">
                          <Button asChild size="sm" onClick={() => setOpen(false)}>
                            <Link href={selected.ctaHref}>
                              {selected.ctaLabel}
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

