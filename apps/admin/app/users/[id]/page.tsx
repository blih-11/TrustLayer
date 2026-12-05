'use client';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Badge,
  Banner,
  Button,
  Field,
  KeyRow,
  Modal,
  PageHeader,
  Panel,
  Skeleton,
  Textarea,
} from '@trustlayer/ui-web';
import { adminApi, errorMessage } from '../../../lib/api';
import { ago, longDate } from '../../../lib/format';
import { aq } from '../../../lib/hooks';
import { AdminShell } from '../../../lib/Shell';

/** AD2-a User detail */
function User() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const u = useQuery({ queryKey: aq.user(id), queryFn: () => adminApi.user(id) });
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const done = (x: Awaited<ReturnType<typeof adminApi.user>>) => {
    qc.setQueryData(aq.user(id), x);
    qc.invalidateQueries({ queryKey: ['a', 'users'] });
  };
  const status = useMutation({
    mutationFn: () =>
      adminApi.setUserStatus(
        id,
        u.data!.status === 'active' ? 'suspended' : 'active',
        reason.trim(),
      ),
    onSuccess: (x) => (done(x), setOpen(false), setReason('')),
  });
  const signOut = useMutation({ mutationFn: () => adminApi.signUserOut(id), onSuccess: done });
  if (!u.data)
    return u.isError ? (
      <Banner tone="danger">{errorMessage(u.error)}</Banner>
    ) : (
      <Skeleton className="h-96 w-full" />
    );
  const x = u.data;
  const suspend = x.status === 'active';
  return (
    <>
      <PageHeader
        title={x.name}
        badge={
          <Badge tone={x.status === 'active' ? 'success' : 'danger'}>
            {x.status === 'active' ? 'Active' : 'Suspended'}
          </Badge>
        }
        subtitle={`${x.id} · Joined ${longDate(x.joinedAt)} · Last active ${ago(x.lastActiveAt).toLowerCase()}`}
        actions={
          <>
            <Button
              variant="outline"
              loading={signOut.isPending}
              disabled={!x.devices}
              onClick={() => signOut.mutate()}
            >
              Sign out of all devices
            </Button>
            <Button
              variant={suspend ? 'danger' : 'primary'}
              onClick={() => (status.reset(), setOpen(true))}
            >
              {suspend ? 'Suspend account' : 'Restore account'}
            </Button>
          </>
        }
      />
      {signOut.isSuccess && (
        <Banner tone="success">
          Signed out of every device. The user must sign in again with their PIN.
        </Banner>
      )}
      {x.flags.map((f) => (
        <Banner key={f} tone="warning" title="Flag">
          {f}
        </Banner>
      ))}
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel title="Account">
          <dl>
            <KeyRow label="Phone">
              <span className="font-mono text-xs">{x.maskedPhone}</span>
            </KeyRow>
            <KeyRow label="Email">{x.maskedEmail ?? '—'}</KeyRow>
            <KeyRow label="Spaces">
              {x.spaces.map((s) => (s === 'credit' ? 'Credit' : 'Healthcare')).join(', ')}
            </KeyRow>
            <KeyRow label="Identity">
              {x.identity === 'full'
                ? 'Full (NIN and BVN verified)'
                : x.identity === 'in_review'
                  ? 'In review'
                  : 'Basic'}
            </KeyRow>
            <KeyRow label="Signed-in devices">{x.devices}</KeyRow>
          </dl>
        </Panel>
        <Panel title="Consents">
          <ul className="flex flex-col gap-3 text-sm">
            {x.consents.map((c) => (
              <li key={c.purpose} className="flex items-center justify-between gap-3">
                <span>
                  {c.purpose}
                  <span className="block text-xs text-text-muted">{longDate(c.at)}</span>
                </span>
                <Badge tone={c.granted ? 'success' : 'neutral'}>
                  {c.granted ? 'Granted' : 'Not granted'}
                </Badge>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-text-muted">
            Only the user can change consents. Staff can see them, not edit them.
          </p>
        </Panel>
      </div>
      <Modal
        open={open}
        title={suspend ? `Suspend ${x.name}?` : `Restore ${x.name}?`}
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant={suspend ? 'danger' : 'primary'}
              disabled={reason.trim().length < 5}
              loading={status.isPending}
              onClick={() => status.mutate()}
            >
              {suspend ? 'Suspend' : 'Restore'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-secondary">
          {suspend
            ? 'They are signed out and cannot sign in. Active plans and repayments continue.'
            : 'They can sign in again with their PIN.'}
        </p>
        {status.isError && <Banner tone="danger">{errorMessage(status.error)}</Banner>}
        <Field label="Reason" htmlFor="reason" hint="Recorded in the audit log">
          <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </Modal>
    </>
  );
}

export default function UserPage() {
  return (
    <AdminShell area="users" title="Users" breadcrumb={['Users', 'User detail']}>
      <User />
    </AdminShell>
  );
}
