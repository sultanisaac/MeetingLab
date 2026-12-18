'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  XCircle,
  Clock,
  QrCode,
  Building,
  Wallet,
  CreditCard,
  Copy,
  Check,
  FlaskConical,
  ShieldCheck,
} from 'lucide-react';
import { formatIDR } from '@/domain/format';
import type { MockPaymentSession } from '@/domain/schemas';
import { simulateMockXenditPaymentAction } from '@/server/actions/payments';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';

const VA_BANKS = [
  { id: 'BCA', name: 'Bank Central Asia (BCA)', va: '8808 0219 0012 3456' },
  { id: 'Mandiri', name: 'Bank Mandiri', va: '8890 8021 9001 2345' },
  { id: 'BNI', name: 'Bank Negara Indonesia (BNI)', va: '8808 9921 0012 3456' },
  { id: 'BRI', name: 'Bank Rakyat Indonesia (BRI)', va: '8821 0099 1234 5678' },
] as const;

const EWALLETS = [
  { id: 'OVO', name: 'OVO', note: 'Push notification to registered +62 mobile number' },
  { id: 'DANA', name: 'DANA', note: 'Instant redirect approval inside DANA app' },
  { id: 'ShopeePay', name: 'ShopeePay', note: 'Deep-link confirmation via ShopeePay QR' },
  { id: 'GoPay', name: 'GoPay', note: 'One-tap authorization in Gojek app' },
] as const;

export function MockXenditSimulator({
  session,
  qrisDataUrl,
}: {
  session: MockPaymentSession;
  qrisDataUrl: string;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [tab, setTab] = React.useState<'qris' | 'va' | 'ewallet' | 'card'>('qris');
  const [selectedBank, setSelectedBank] = React.useState<string>('BCA');
  const [selectedWallet, setSelectedWallet] = React.useState<string>('GoPay');
  const [copiedVa, setCopiedVa] = React.useState(false);
  const [busyOutcome, setBusyOutcome] = React.useState<'paid' | 'failed' | 'expired' | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const activeChannelLabel =
    tab === 'qris'
      ? 'QRIS (Xendit Test)'
      : tab === 'va'
        ? `${selectedBank} Virtual Account`
        : tab === 'ewallet'
          ? `${selectedWallet} e-Wallet`
          : 'Visa Test Card •••• 4242';

  const activeBank = VA_BANKS.find((b) => b.id === selectedBank) ?? VA_BANKS[0];

  const handleCopyVa = () => {
    void navigator.clipboard?.writeText(activeBank.va.replace(/\s+/g, ''));
    setCopiedVa(true);
    setTimeout(() => setCopiedVa(false), 1800);
  };

  const handleSimulate = async (outcome: 'paid' | 'failed' | 'expired') => {
    setBusyOutcome(outcome);
    setError(null);
    try {
      const res = await simulateMockXenditPaymentAction({
        paymentId: session.paymentId,
        outcome,
        paymentChannel: activeChannelLabel,
      });

      if (!res.ok || !res.redirectUrl) {
        setError(res.error ?? 'Simulation failed.');
        return;
      }

      toast({
        title:
          outcome === 'paid'
            ? 'Payment webhook settled (PAID)'
            : outcome === 'failed'
              ? 'Payment failure simulated'
              : 'Payment expiry simulated',
        description: `Processed via /api/webhooks/xendit (${activeChannelLabel})`,
        variant: outcome === 'paid' ? 'success' : 'danger',
      });

      router.push(res.redirectUrl);
    } finally {
      setBusyOutcome(null);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Clearly Labeled Demo Banner */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-signal-500/60 bg-navy-900 px-5 py-3.5 text-neutral-0">
        <div className="flex items-center gap-2.5">
          <FlaskConical className="h-5 w-5 text-signal-500" />
          <div>
            <p className="text-sm font-bold text-neutral-0">
              MeetingLab Xendit Test Simulator (Demo Mode)
            </p>
            <p className="text-xs text-neutral-300">
              No real money is charged. Buttons below invoke our live{' '}
              <code className="font-lab text-signal-500">/api/webhooks/xendit</code> handler with a
              verified callback token.
            </p>
          </div>
        </div>
        <Badge variant="signalDark" className="font-lab">
          PAYMENT_MODE=mock
        </Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Channel Selector & Fake Payment Details */}
        <div className="rounded-[24px] border border-neutral-200 bg-neutral-0 p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-neutral-200 pb-4">
            <div>
              <p className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
                INVOICE {session.invoiceNumber}
              </p>
              <h1 className="mt-1 text-xl font-extrabold text-navy-900">
                Select test payment channel
              </h1>
            </div>
            <div className="text-right">
              <p className="font-lab text-[11px] uppercase text-slate-500">Amount due</p>
              <p className="font-lab text-xl font-extrabold text-navy-900" data-testid="mock-pay-amount">
                {formatIDR(session.amountIdr)}
              </p>
            </div>
          </div>

          <Tabs
            value={tab}
            onValueChange={(v) => setTab(v as typeof tab)}
            className="mt-5"
          >
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="qris" className="gap-1.5 text-xs">
                <QrCode className="h-3.5 w-3.5" />
                QRIS
              </TabsTrigger>
              <TabsTrigger value="va" className="gap-1.5 text-xs">
                <Building className="h-3.5 w-3.5" />
                VA Bank
              </TabsTrigger>
              <TabsTrigger value="ewallet" className="gap-1.5 text-xs">
                <Wallet className="h-3.5 w-3.5" />
                e-Wallet
              </TabsTrigger>
              <TabsTrigger value="card" className="gap-1.5 text-xs">
                <CreditCard className="h-3.5 w-3.5" />
                Card
              </TabsTrigger>
            </TabsList>

            {/* QRIS */}
            <TabsContent value="qris">
              <div className="flex flex-col items-center rounded-[18px] border border-neutral-200 bg-cloud-50 p-6 text-center">
                <p className="font-lab text-xs font-bold uppercase tracking-wider text-navy-900">
                  DEMO QRIS · MEETINGLAB JAKARTA
                </p>
                <div className="mt-4 rounded-[16px] border border-neutral-200 bg-neutral-0 p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrisDataUrl}
                    alt={`Demo QRIS code for ${session.invoiceNumber}`}
                    width={200}
                    height={200}
                    className="h-[200px] w-[200px]"
                  />
                </div>
                <p className="mt-3 font-lab text-xs text-slate-500">
                  NMID: ID1026000MEETINGLAB · Ref: {session.invoiceNumber}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  This is a demonstration QR code. Click <strong>Simulate success</strong> to settle
                  immediately.
                </p>
              </div>
            </TabsContent>

            {/* Virtual Account */}
            <TabsContent value="va">
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {VA_BANKS.map((bank) => (
                    <button
                      key={bank.id}
                      type="button"
                      onClick={() => setSelectedBank(bank.id)}
                      className={`rounded-[10px] border px-3 py-2.5 font-lab text-xs font-bold transition-colors cursor-pointer ${
                        selectedBank === bank.id
                          ? 'border-signal-500 bg-signal-100 text-ink'
                          : 'border-neutral-200 bg-cloud-50 text-navy-900 hover:bg-mist-100'
                      }`}
                    >
                      {bank.id}
                    </button>
                  ))}
                </div>

                <div className="rounded-[16px] border border-neutral-200 bg-cloud-50 p-5">
                  <p className="text-xs font-semibold text-slate-500">{activeBank.name} (Test VA)</p>
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-[10px] border border-neutral-200 bg-neutral-0 px-4 py-3">
                    <span className="font-lab text-lg font-extrabold tracking-wider text-navy-900">
                      {activeBank.va}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyVa}
                      className="inline-flex items-center gap-1 rounded-[6px] bg-mist-100 px-2.5 py-1.5 text-xs font-semibold text-navy-900 hover:bg-neutral-200 cursor-pointer"
                    >
                      {copiedVa ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedVa ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="mt-2.5 text-xs text-slate-500">
                    Account holder: <strong>PT MeetingLab Ruang Jakarta (DEMO)</strong> · Exact
                    transfer: <strong className="font-lab">{formatIDR(session.amountIdr)}</strong>
                  </p>
                </div>
              </div>
            </TabsContent>

            {/* e-Wallet */}
            <TabsContent value="ewallet">
              <div className="grid gap-2.5 sm:grid-cols-2">
                {EWALLETS.map((wallet) => (
                  <button
                    key={wallet.id}
                    type="button"
                    onClick={() => setSelectedWallet(wallet.id)}
                    className={`rounded-[14px] border p-4 text-left transition-colors cursor-pointer ${
                      selectedWallet === wallet.id
                        ? 'border-signal-500 bg-signal-100/70'
                        : 'border-neutral-200 bg-cloud-50 hover:bg-mist-100'
                    }`}
                  >
                    <p className="text-sm font-bold text-navy-900">{wallet.name}</p>
                    <p className="mt-1 text-xs text-slate-500">{wallet.note}</p>
                  </button>
                ))}
              </div>
            </TabsContent>

            {/* Test Card */}
            <TabsContent value="card">
              <div className="rounded-[18px] bg-navy-800 p-5 text-neutral-0">
                <div className="flex items-center justify-between">
                  <span className="font-lab text-xs uppercase tracking-wider text-signal-500">
                    DEMO CORPORATE CARD
                  </span>
                  <span className="font-lab text-xs text-neutral-300">VISA TEST</span>
                </div>
                <p className="mt-6 font-lab text-xl font-bold tracking-[0.2em]">
                  4242 •••• •••• 4242
                </p>
                <div className="mt-6 flex items-center justify-between text-xs text-neutral-300">
                  <span>{session.payerName.toUpperCase()}</span>
                  <span className="font-lab">EXP 12/29 · CVV 123</span>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>

        {/* Right: Order Details + Webhook Simulation Controls */}
        <aside className="space-y-4 lg:col-span-5">
          <div className="rounded-[24px] border border-neutral-200 bg-neutral-0 p-6 shadow-[var(--shadow-floating)]">
            <h2 className="text-base font-bold text-navy-900">Order summary</h2>
            <p className="mt-2 text-sm text-slate-500">{session.description}</p>

            <dl className="mt-4 space-y-2 border-y border-neutral-200 py-4 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">Payer</dt>
                <dd className="font-semibold text-navy-900">{session.payerName}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Email</dt>
                <dd className="font-lab text-navy-900">{session.payerEmail}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Selected channel</dt>
                <dd className="font-semibold text-steel-600">{activeChannelLabel}</dd>
              </div>
              <div className="flex justify-between pt-2 text-sm font-bold text-navy-900">
                <dt>Total (incl. PPN 11%)</dt>
                <dd className="font-lab">{formatIDR(session.amountIdr)}</dd>
              </div>
            </dl>

            {error ? (
              <p role="alert" className="mt-3 rounded-[8px] bg-danger/10 p-2.5 text-xs font-semibold text-danger">
                {error}
              </p>
            ) : null}

            <div className="mt-5 space-y-2.5">
              <p className="font-lab text-[11px] font-bold uppercase tracking-wider text-slate-500">
                TRIGGER XENDIT WEBHOOK OUTCOME
              </p>
              <Button
                type="button"
                size="lg"
                variant="primary"
                className="w-full"
                disabled={busyOutcome !== null}
                onClick={() => void handleSimulate('paid')}
                data-testid="mock-pay-success"
              >
                <CheckCircle2 className="h-4 w-4" />
                {busyOutcome === 'paid' ? 'Sending PAID webhook…' : 'Simulate success'}
              </Button>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  size="md"
                  variant="outline"
                  disabled={busyOutcome !== null}
                  onClick={() => void handleSimulate('failed')}
                  data-testid="mock-pay-fail"
                >
                  <XCircle className="h-4 w-4 text-danger" />
                  {busyOutcome === 'failed' ? 'Failing…' : 'Simulate failure'}
                </Button>
                <Button
                  type="button"
                  size="md"
                  variant="outline"
                  disabled={busyOutcome !== null}
                  onClick={() => void handleSimulate('expired')}
                  data-testid="mock-pay-expire"
                >
                  <Clock className="h-4 w-4 text-slate-500" />
                  {busyOutcome === 'expired' ? 'Expiring…' : 'Let it expire'}
                </Button>
              </div>
            </div>

            <p className="mt-4 flex items-center justify-center gap-1.5 font-lab text-[11px] text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-success" />
              Verified via timing-safe x-callback-token + Redis idempotency
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

