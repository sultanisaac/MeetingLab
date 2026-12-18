'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Save, KeyRound } from 'lucide-react';
import type { Company, User } from '@/domain/schemas';
import { changePasswordAction, updateSettingsAction } from '@/server/actions/portal';
import { Button } from '@/components/ui/button';
import { FieldLabel, Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/toast';

export function PortalSettingsClient({
  user,
  company,
}: {
  user: User;
  company: Company | null;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [name, setName] = React.useState(user.name);
  const [phone, setPhone] = React.useState(user.phone);
  const [companyName, setCompanyName] = React.useState(company?.name ?? '');
  const [npwp, setNpwp] = React.useState(company?.npwp ?? '');
  const [industry, setIndustry] = React.useState(company?.industry ?? '');
  const [emailOnMailArrival, setEmailOnMailArrival] = React.useState(
    user.notificationPrefs.emailOnMailArrival,
  );
  const [emailOnBookingConfirm, setEmailOnBookingConfirm] = React.useState(
    user.notificationPrefs.emailOnBookingConfirm,
  );
  const [emailOnInvoice, setEmailOnInvoice] = React.useState(
    user.notificationPrefs.emailOnInvoice,
  );
  const [whatsappAlerts, setWhatsappAlerts] = React.useState(
    user.notificationPrefs.whatsappAlerts,
  );
  const [savingProfile, setSavingProfile] = React.useState(false);

  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [savingPassword, setSavingPassword] = React.useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await updateSettingsAction({
        name,
        phone,
        companyName,
        npwp,
        industry,
        emailOnMailArrival,
        emailOnBookingConfirm,
        emailOnInvoice,
        whatsappAlerts,
      });
      if (!res.ok) {
        toast({ title: 'Could not save settings', description: res.error, variant: 'danger' });
        return;
      }
      toast({ title: 'Settings saved', description: res.message, variant: 'success' });
      router.refresh();
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      const res = await changePasswordAction({ currentPassword, newPassword });
      if (!res.ok) {
        toast({ title: 'Password change failed', description: res.error, variant: 'danger' });
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      toast({ title: 'Password updated', description: res.message, variant: 'success' });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
          ACCOUNT & COMPANY PREFERENCES
        </p>
        <h1 className="mt-1 text-h2 text-navy-900">Settings</h1>
      </div>

      <form
        onSubmit={(e) => void handleSaveProfile(e)}
        className="space-y-6 rounded-[22px] border border-neutral-200 bg-neutral-0 p-6"
      >
        <div>
          <h2 className="text-base font-bold text-navy-900">Profile & Company Details</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="set-name">Full name</FieldLabel>
              <Input id="set-name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor="set-phone">Phone / WhatsApp</FieldLabel>
              <Input id="set-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            {company ? (
              <>
                <div>
                  <FieldLabel htmlFor="set-company">Company name</FieldLabel>
                  <Input
                    id="set-company"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="set-npwp">Company NPWP</FieldLabel>
                  <Input id="set-npwp" value={npwp} onChange={(e) => setNpwp(e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <FieldLabel htmlFor="set-industry">Industry</FieldLabel>
                  <Input
                    id="set-industry"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                  />
                </div>
              </>
            ) : null}
          </div>
        </div>

        <div className="border-t border-neutral-200 pt-5">
          <h2 className="text-base font-bold text-navy-900">Notification Preferences</h2>
          <div className="mt-3 space-y-3">
            {[
              {
                label: 'Instant mail & package arrival alerts',
                desc: 'Send portal & email alerts whenever lobby reception logs an item.',
                checked: emailOnMailArrival,
                onChange: setEmailOnMailArrival,
              },
              {
                label: 'Booking confirmations & calendar invites',
                desc: 'Receive .ics attachments and check-in codes for room bookings.',
                checked: emailOnBookingConfirm,
                onChange: setEmailOnBookingConfirm,
              },
              {
                label: 'Invoice & Xendit payment receipts',
                desc: 'Send monthly renewal PDFs and PPN 11% receipts to billing email.',
                checked: emailOnInvoice,
                onChange: setEmailOnInvoice,
              },
              {
                label: 'Urgent WhatsApp alert for tax/bank mail',
                desc: 'Optional secondary escalation for DJP and bank envelopes.',
                checked: whatsappAlerts,
                onChange: setWhatsappAlerts,
              },
            ].map((pref) => (
              <div
                key={pref.label}
                className="flex items-center justify-between gap-4 rounded-[14px] bg-cloud-50 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-navy-900">{pref.label}</p>
                  <p className="text-xs text-slate-500">{pref.desc}</p>
                </div>
                <Switch checked={pref.checked} onCheckedChange={pref.onChange} />
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={savingProfile}>
            <Save className="h-4 w-4" />
            {savingProfile ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </form>

      {/* Password Change */}
      <form
        onSubmit={(e) => void handleChangePassword(e)}
        className="space-y-4 rounded-[22px] border border-neutral-200 bg-neutral-0 p-6"
      >
        <h2 className="text-base font-bold text-navy-900">Change Password</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="pw-current">Current password</FieldLabel>
            <Input
              id="pw-current"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="pw-new">New password (min 8 chars)</FieldLabel>
            <Input
              id="pw-new"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
        </div>
        <div className="flex justify-end">
          <Button type="submit" variant="outline" disabled={savingPassword}>
            <KeyRound className="h-4 w-4" />
            {savingPassword ? 'Updating…' : 'Update password'}
          </Button>
        </div>
      </form>
    </div>
  );
}

