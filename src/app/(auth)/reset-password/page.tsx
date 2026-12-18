'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { KeyRound } from 'lucide-react';
import { completePasswordResetAction } from '@/server/actions/auth';
import { BrandLogo } from '@/components/layout/brand-logo';
import { Button } from '@/components/ui/button';
import { FieldLabel, Input } from '@/components/ui/input';

function ResetPasswordInner() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await completePasswordResetAction({ token, password });
      if (!res.ok || !res.redirectTo) {
        setError(res.error ?? 'Could not reset password.');
        return;
      }
      router.push(res.redirectTo);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-6">
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <FieldLabel htmlFor="new-password">New password (min 8 chars)</FieldLabel>
          <Input
            id="new-password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Choose a new password"
          />
        </div>
        {error ? <p className="text-xs font-semibold text-danger">{error}</p> : null}
        <Button type="submit" size="lg" disabled={busy || !token} className="w-full">
          <KeyRound className="h-4 w-4" />
          {busy ? 'Updating password…' : 'Update password'}
        </Button>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-cloud-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <Link href="/" className="inline-block">
            <BrandLogo dark={false} />
          </Link>
          <h1 className="mt-4 text-h2 text-navy-900">Choose a new password</h1>
        </div>
        <React.Suspense fallback={<div className="h-40 rounded-[22px] bg-mist-100" />}>
          <ResetPasswordInner />
        </React.Suspense>
      </div>
    </div>
  );
}

