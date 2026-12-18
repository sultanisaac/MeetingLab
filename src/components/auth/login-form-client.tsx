'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Building2, ShieldCheck, KeyRound } from 'lucide-react';
import { DEMO_ADMIN_EMAIL, DEMO_PASSWORD, DEMO_TENANT_EMAIL } from '@/domain/constants';
import { loginInputSchema } from '@/domain/schemas';
import type { z } from 'zod';
import { demoQuickLoginAction, loginAction } from '@/server/actions/auth';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FieldError, FieldLabel, Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

type LoginValues = z.infer<typeof loginInputSchema>;

export function LoginFormClient({
  nextPath,
  demoMode,
  resetSuccess,
}: {
  nextPath?: string;
  demoMode: boolean;
  resetSuccess: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [quickBusy, setQuickBusy] = React.useState<'tenant' | 'admin' | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginInputSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginValues) => {
    setServerError(null);
    const res = await loginAction(values, nextPath);
    if (!res.ok || !res.redirectTo) {
      setServerError(res.error ?? 'Could not sign in.');
      return;
    }
    toast({ title: 'Signed in', description: 'Welcome back to MeetingLab.', variant: 'success' });
    router.push(res.redirectTo);
    router.refresh();
  };

  const handleQuickLogin = async (persona: 'tenant' | 'admin') => {
    setQuickBusy(persona);
    setServerError(null);
    try {
      const res = await demoQuickLoginAction(persona, nextPath);
      if (!res.ok || !res.redirectTo) {
        setServerError(res.error ?? 'Demo login failed.');
        return;
      }
      toast({
        title: persona === 'admin' ? 'Signed in as Admin' : 'Signed in as Demo Tenant',
        description:
          persona === 'admin'
            ? 'Raka Mahendra · MeetingLab Operations Console'
            : 'PT Nusantara Kreatif Digital · Business Plan',
        variant: 'success',
      });
      router.push(res.redirectTo);
      router.refresh();
    } finally {
      setQuickBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      {resetSuccess ? (
        <div className="rounded-[12px] border border-success/40 bg-success/10 px-4 py-3 text-xs font-semibold text-success">
          Password updated successfully. Sign in with your new password below.
        </div>
      ) : null}

      {/* One-click Demo Accounts */}
      {demoMode ? (
        <div className="rounded-[20px] border border-signal-500/60 bg-navy-800 p-5 text-neutral-0">
          <div className="flex items-center justify-between gap-2">
            <span className="font-lab text-xs font-bold uppercase tracking-wider text-signal-500">
              ONE-CLICK DEMO ACCOUNTS
            </span>
            <Badge variant="signalDark">Instant login</Badge>
          </div>
          <p className="mt-1.5 text-xs text-neutral-300">
            Skip typing credentials — launch the seeded Tenant Portal or Admin Console directly.
          </p>

          <div className="mt-4 grid gap-2.5">
            <button
              type="button"
              disabled={quickBusy !== null}
              onClick={() => void handleQuickLogin('tenant')}
              data-testid="demo-login-tenant"
              className="flex items-center justify-between gap-3 rounded-[12px] border border-line-400/70 bg-navy-900 p-3.5 text-left transition-colors hover:border-signal-500 cursor-pointer disabled:opacity-60"
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-signal-500 text-ink">
                  <Building2 className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-neutral-0">
                    {quickBusy === 'tenant' ? 'Signing in…' : 'Log in as Tenant'}
                  </p>
                  <p className="text-xs text-neutral-300">
                    PT Nusantara Kreatif Digital · Business Plan
                  </p>
                  <p className="mt-0.5 font-lab text-[11px] text-signal-500">
                    {DEMO_TENANT_EMAIL} / {DEMO_PASSWORD}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-signal-500" />
            </button>

            <button
              type="button"
              disabled={quickBusy !== null}
              onClick={() => void handleQuickLogin('admin')}
              data-testid="demo-login-admin"
              className="flex items-center justify-between gap-3 rounded-[12px] border border-line-400/70 bg-navy-900 p-3.5 text-left transition-colors hover:border-signal-500 cursor-pointer disabled:opacity-60"
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-steel-600 text-neutral-0">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-neutral-0">
                    {quickBusy === 'admin' ? 'Signing in…' : 'Log in as Admin'}
                  </p>
                  <p className="text-xs text-neutral-300">
                    Operations Console · Today Board & Mailroom Logger
                  </p>
                  <p className="mt-0.5 font-lab text-[11px] text-neutral-300">
                    {DEMO_ADMIN_EMAIL} / {DEMO_PASSWORD}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-neutral-300" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Standard Email + Password Form */}
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="space-y-4 rounded-[20px] border border-neutral-200 bg-neutral-0 p-6"
      >
        <div>
          <FieldLabel htmlFor="login-email">Work email</FieldLabel>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="you@company.co.id"
            {...register('email')}
          />
          <FieldError message={errors.email?.message} />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold uppercase tracking-wider text-navy-900"
            >
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-semibold text-steel-600 hover:text-navy-900"
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="login-password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            {...register('password')}
          />
          <FieldError message={errors.password?.message} />
        </div>

        {serverError ? (
          <p role="alert" className="rounded-[8px] bg-danger/10 px-3 py-2 text-xs font-semibold text-danger">
            {serverError}
          </p>
        ) : null}

        <Button type="submit" size="lg" disabled={isSubmitting} className="w-full">
          <KeyRound className="h-4 w-4" />
          {isSubmitting ? 'Signing in…' : 'Sign in with email'}
        </Button>

        <p className="text-center text-xs text-slate-500">
          New to MeetingLab?{' '}
          <Link href="/register" className="font-bold text-steel-600 hover:text-navy-900">
            Create a company account
          </Link>
        </p>
      </form>
    </div>
  );
}

