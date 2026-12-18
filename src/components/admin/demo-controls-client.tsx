'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  CalendarPlus,
  MailPlus,
  RefreshCw,
  RotateCcw,
  CheckCircle2,
  FlaskConical,
} from 'lucide-react';
import {
  adminGenerateWeekBookingsAction,
  adminResetDemoDataAction,
  adminSimulateBillingCycleAction,
  adminSimulateIncomingMailAction,
} from '@/server/actions/admin';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';

export function DemoControlsClient({ backend }: { backend: 'redis' | 'memory' }) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = React.useState<string | null>(null);
  const [logs, setLogs] = React.useState<Array<{ time: string; message: string }>>([]);

  const runAction = async (
    key: string,
    fn: () => Promise<{ ok: boolean; message?: string; error?: string }>,
  ) => {
    setBusy(key);
    try {
      const res = await fn();
      if (!res.ok) {
        toast({ title: 'Demo action failed', description: res.error, variant: 'danger' });
        return;
      }
      const msg = res.message ?? 'Completed.';
      setLogs((prev) => [{ time: new Date().toLocaleTimeString(), message: msg }, ...prev]);
      toast({ title: 'Demo control executed', description: msg, variant: 'success' });
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  const controls = [
    {
      key: 'billing',
      testId: 'demo-sim-billing-cycle',
      icon: RefreshCw,
      title: 'Simulate next billing cycle',
      description:
        'Generates paid recurring renewal invoices for active tenants AND triggers one failed→retrying renewal for PT Nusantara Kreatif Digital (immediately visible in Portal → Billing + Demo Inbox).',
      buttonLabel: 'Simulate billing cycle',
      variant: 'primary' as const,
      action: adminSimulateBillingCycleAction,
    },
    {
      key: 'mail',
      testId: 'demo-sim-mail',
      icon: MailPlus,
      title: 'Simulate incoming mail',
      description:
        'Logs a fresh DJP/Bank/DHL envelope for PT Nusantara Kreatif Digital, firing an instant notification bell badge and Demo Inbox alert.',
      buttonLabel: 'Drop incoming mail',
      variant: 'dark' as const,
      action: adminSimulateIncomingMailAction,
    },
    {
      key: 'bookings',
      testId: 'demo-sim-bookings',
      icon: CalendarPlus,
      title: 'Generate random bookings for this week',
      description:
        'Populates 8 non-overlapping meeting room reservations across Menteng, Kebon Sirih, and Thamrin for the upcoming 7 days.',
      buttonLabel: 'Generate week bookings',
      variant: 'outline' as const,
      action: adminGenerateWeekBookingsAction,
    },
    {
      key: 'reset',
      testId: 'demo-reset-data',
      icon: RotateCcw,
      title: 'Reset demo data',
      description:
        'Wipes the active store and restores the clean Central Jakarta seed dataset (3 locations, 14 rooms, 25 companies, ~200 bookings, ~120 mail items, ~80 invoices, 15 leads).',
      buttonLabel: 'Reset all demo data',
      variant: 'danger' as const,
      action: adminResetDemoDataAction,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
            PITCH SIMULATOR CONTROLS
          </p>
          <h1 className="mt-1 text-h2 text-navy-900">Demo Controls</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Trigger realistic Virtual Office lifecycle events live during client pitches.
          </p>
        </div>
        <Badge variant="signal" className="font-lab uppercase">
          <FlaskConical className="h-3.5 w-3.5" />
          Store: {backend}
        </Badge>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {controls.map((ctrl) => {
          const Icon = ctrl.icon;
          return (
            <div
              key={ctrl.key}
              className="flex flex-col justify-between rounded-[22px] border border-neutral-200 bg-neutral-0 p-6"
            >
              <div>
                <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-navy-800 text-signal-500">
                  <Icon className="h-5 w-5" />
                </span>
                <h2 className="mt-4 text-base font-bold text-navy-900">{ctrl.title}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{ctrl.description}</p>
              </div>
              <div className="mt-5">
                <Button
                  type="button"
                  variant={ctrl.variant}
                  disabled={busy !== null}
                  onClick={() => void runAction(ctrl.key, ctrl.action)}
                  data-testid={ctrl.testId}
                  className="w-full"
                >
                  {busy === ctrl.key ? 'Running…' : ctrl.buttonLabel}
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {logs.length > 0 ? (
        <div className="rounded-[20px] border border-neutral-200 bg-navy-950 p-5 text-neutral-0">
          <p className="font-lab text-xs font-bold uppercase tracking-wider text-signal-500">
            EXECUTION LOG
          </p>
          <ul className="mt-3 space-y-2 text-xs">
            {logs.map((entry, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                <span className="font-lab text-neutral-400">[{entry.time}]</span>
                <span className="text-neutral-100">{entry.message}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

