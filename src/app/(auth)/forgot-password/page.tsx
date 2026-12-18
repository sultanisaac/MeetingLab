'use client';

import * as React from 'react';
import Link from 'next/link';
import { Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { requestPasswordResetAction } from '@/server/actions/auth';
import { BrandLogo } from '@/components/layout/brand-logo';
import { Button } from '@/components/ui/button';
import { FieldLabel, Input } from '@/components/ui/input';

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState('');
  const [sent, setSent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await requestPasswordResetAction({ email });
      if (!res.ok) {
        setError(res.error ?? 'Could not process request.');
        return;
      }
      setSent(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-cloud-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <Link href="/" className="inline-block">
            <BrandLogo dark={false} />
          </Link>
          <h1 className="mt-4 text-h2 text-navy-900">Reset your password</h1>
        </div>

        <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-6">
          {sent ? (
            <div className="text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success/15 text-success">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="mt-3 text-base font-bold text-navy-900">
                Reset link sent to Demo Inbox
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                Because this demo doesn&apos;t transmit external SMTP mail, click the floating{' '}
                <strong>Demo Inbox</strong> button in the bottom-right corner to open your password
                reset link immediately.
              </p>
              <Button asChild variant="outline" className="mt-5 w-full">
                <Link href="/login">Back to sign in</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <p className="text-xs text-slate-500">
                Enter your account email (for example <code className="font-lab">tenant@meetinglab.demo</code>)
                and we&apos;ll drop a password reset link into the Demo Inbox.
              </p>
              <div>
                <FieldLabel htmlFor="forgot-email">Work email</FieldLabel>
                <Input
                  id="forgot-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tenant@meetinglab.demo"
                />
              </div>
              {error ? <p className="text-xs font-semibold text-danger">{error}</p> : null}
              <Button type="submit" size="lg" disabled={busy} className="w-full">
                <Mail className="h-4 w-4" />
                {busy ? 'Generating link…' : 'Send reset link to Demo Inbox'}
              </Button>
              <Link
                href="/login"
                className="flex items-center justify-center gap-1 text-xs font-semibold text-steel-600 hover:text-navy-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to sign in
              </Link>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

