'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { UserPlus, Shield, Users } from 'lucide-react';
import type { User } from '@/domain/schemas';
import {
  inviteTeamMemberAction,
  toggleMemberPermissionAction,
} from '@/server/actions/portal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FieldLabel, Input, SelectNative } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

export function PortalTeamClient({
  members,
  seatsIncluded,
  currentUserId,
}: {
  members: User[];
  seatsIncluded: number;
  currentUserId: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [inviteOpen, setInviteOpen] = React.useState(false);
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [role, setRole] = React.useState<'tenant_member' | 'tenant_owner'>('tenant_member');
  const [canBookRooms, setCanBookRooms] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await inviteTeamMemberAction({ name, email, role, canBookRooms });
      if (!res.ok) {
        setError(res.error ?? 'Could not send invite.');
        return;
      }
      setInviteOpen(false);
      setName('');
      setEmail('');
      toast({
        title: 'Teammate invited',
        description: res.message,
        variant: 'success',
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleToggleBooking = async (memberId: string, nextVal: boolean) => {
    const res = await toggleMemberPermissionAction(memberId, nextVal);
    if (!res.ok) {
      toast({ title: 'Permission update failed', description: res.error, variant: 'danger' });
      return;
    }
    toast({ title: 'Permissions updated', description: res.message, variant: 'success' });
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
            WORKSPACE SEATS · {members.length} / {seatsIncluded} USED
          </p>
          <h1 className="mt-1 text-h2 text-navy-900">Team Members</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Invite colleagues and control who can spend monthly meeting room quota.
          </p>
        </div>
        <Button type="button" size="sm" onClick={() => setInviteOpen(true)}>
          <UserPlus className="h-4 w-4" />
          Invite member
        </Button>
      </div>

      {/* Mobile Team Member Cards */}
      <div className="space-y-3 md:hidden">
        {members.map((member) => {
          const isSelf = member.id === currentUserId;
          return (
            <div
              key={member.id}
              className="rounded-[20px] border border-neutral-200 bg-neutral-0 p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy-800 font-lab text-xs font-bold text-signal-500">
                    {member.name
                      .split(' ')
                      .slice(0, 2)
                      .map((s) => s[0])
                      .join('')
                      .toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-bold text-navy-900">
                      {member.name}{' '}
                      {isSelf ? (
                        <span className="text-xs font-normal text-slate-500">(You)</span>
                      ) : null}
                    </p>
                    <p className="truncate font-lab text-xs text-slate-500">{member.email}</p>
                  </div>
                </div>
                <Badge
                  variant={member.role === 'tenant_owner' ? 'signal' : 'neutral'}
                  className="shrink-0"
                >
                  {member.role === 'tenant_owner' ? (
                    <Shield className="h-3 w-3" />
                  ) : (
                    <Users className="h-3 w-3" />
                  )}
                  {member.role === 'tenant_owner' ? 'Owner' : 'Member'}
                </Badge>
              </div>

              <div className="flex items-center justify-between rounded-[12px] bg-cloud-50 px-3.5 py-2.5 text-xs">
                <div>
                  <p className="font-semibold text-navy-900">Can book rooms</p>
                  <p className="font-lab text-[11px] text-slate-500">
                    Billing: {member.permissions.canManageBilling ? 'Full access' : 'Read only'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-500">
                    {member.permissions.canBookRooms ? 'Allowed' : 'View only'}
                  </span>
                  <Switch
                    checked={member.permissions.canBookRooms}
                    disabled={member.role === 'tenant_owner'}
                    onCheckedChange={(val) => void handleToggleBooking(member.id, val)}
                    aria-label={`Allow ${member.name} to book meeting rooms`}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Team Table */}
      <div className="hidden overflow-hidden rounded-[22px] border border-neutral-200 bg-neutral-0 md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 bg-cloud-50 font-lab text-xs uppercase text-slate-500">
                <th className="px-6 py-3.5">Member</th>
                <th className="px-4 py-3.5">Role</th>
                <th className="px-4 py-3.5">Can Book Rooms</th>
                <th className="px-6 py-3.5 text-right">Billing Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {members.map((member) => {
                const isSelf = member.id === currentUserId;
                return (
                  <tr key={member.id} className="hover:bg-cloud-50/70">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-navy-800 font-lab text-xs font-bold text-signal-500">
                          {member.name
                            .split(' ')
                            .slice(0, 2)
                            .map((s) => s[0])
                            .join('')
                            .toUpperCase()}
                        </span>
                        <div>
                          <p className="font-bold text-navy-900">
                            {member.name}{' '}
                            {isSelf ? (
                              <span className="text-xs font-normal text-slate-500">(You)</span>
                            ) : null}
                          </p>
                          <p className="font-lab text-xs text-slate-500">{member.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <Badge variant={member.role === 'tenant_owner' ? 'signal' : 'neutral'}>
                        {member.role === 'tenant_owner' ? (
                          <Shield className="h-3 w-3" />
                        ) : (
                          <Users className="h-3 w-3" />
                        )}
                        {member.role === 'tenant_owner' ? 'Owner' : 'Member'}
                      </Badge>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2.5">
                        <Switch
                          checked={member.permissions.canBookRooms}
                          disabled={member.role === 'tenant_owner'}
                          onCheckedChange={(val) => void handleToggleBooking(member.id, val)}
                          aria-label={`Allow ${member.name} to book meeting rooms`}
                        />
                        <span className="text-xs text-slate-500">
                          {member.permissions.canBookRooms ? 'Allowed' : 'View only'}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right font-lab text-xs text-slate-500">
                      {member.permissions.canManageBilling ? 'Full access' : 'Read only'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite a team member</DialogTitle>
            <DialogDescription>
              In demo mode, the invitation email appears immediately inside the Demo Inbox.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleInvite(e)} className="space-y-4">
            <div>
              <FieldLabel htmlFor="inv-name">Full name</FieldLabel>
              <Input
                id="inv-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Rama Aditya"
              />
            </div>
            <div>
              <FieldLabel htmlFor="inv-email">Work email</FieldLabel>
              <Input
                id="inv-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rama@nusantarakreatif.demo"
              />
            </div>
            <div>
              <FieldLabel htmlFor="inv-role">Portal role</FieldLabel>
              <SelectNative
                id="inv-role"
                value={role}
                onChange={(e) => setRole(e.target.value as 'tenant_member' | 'tenant_owner')}
              >
                <option value="tenant_member">Team Member</option>
                <option value="tenant_owner">Company Owner</option>
              </SelectNative>
            </div>
            <div className="flex items-center justify-between rounded-[12px] bg-cloud-50 px-4 py-3">
              <div>
                <p className="text-xs font-bold text-navy-900">Allow meeting room bookings</p>
                <p className="text-[11px] text-slate-500">
                  Can reserve rooms using company monthly quota
                </p>
              </div>
              <Switch checked={canBookRooms} onCheckedChange={setCanBookRooms} />
            </div>
            {error ? <p className="text-xs font-semibold text-danger">{error}</p> : null}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? 'Sending invite…' : 'Send invite'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

