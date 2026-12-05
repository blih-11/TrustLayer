'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { lenderRoleLabel, type LenderRole, type LenderStaff } from '@trustlayer/types';
import {
  Avatar,
  Badge,
  Banner,
  Button,
  DataTable,
  Field,
  Input,
  Modal,
  PageHeader,
  Panel,
  Select,
  Skeleton,
  type Tone,
} from '@trustlayer/ui-web';
import { ago } from '../../../../lib/format';
import { errorMessage, lenderApi } from '../../../../lib/lender/api';
import { lq } from '../../../../lib/lender/hooks';
import { LenderShell } from '../../../../lib/lender/Shell';
import { useMe } from '../../../../lib/lender/session';

const roles = Object.keys(lenderRoleLabel) as LenderRole[];
const roleInfo: Record<LenderRole, { access: string; body: string }> = {
  administrator: { access: 'Full access', body: 'Manage team, billing, API keys and assessments.' },
  credit_analyst: {
    access: 'Assessments only',
    body: 'Create assessments and review reports. No billing or API access.',
  },
  api_administrator: {
    access: 'Integration access',
    body: 'Manage API keys, webhooks and request logs. No borrower reports.',
  },
};
const status: Record<LenderStaff['status'], { label: string; tone: Tone }> = {
  active: { label: 'Active', tone: 'success' },
  invited: { label: 'Invited', tone: 'warning' },
  disabled: { label: 'Disabled', tone: 'neutral' },
};

/** LD11 Team and roles */
function Team() {
  const { staff: me } = useMe();
  const qc = useQueryClient();
  const team = useQuery({ queryKey: lq.team, queryFn: lenderApi.team });
  const [invite, setInvite] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<LenderRole>('credit_analyst');
  const [manage, setManage] = useState<LenderStaff | null>(null);
  const [newRole, setNewRole] = useState<LenderRole>('credit_analyst');
  const refresh = () => qc.invalidateQueries({ queryKey: lq.team });
  const send = useMutation({
    mutationFn: () =>
      lenderApi.invite({ name: name.trim() || undefined, email: email.trim(), role }),
    onSuccess: () => (refresh(), setInvite(false)),
  });
  const resend = useMutation({ mutationFn: lenderApi.resendInvite });
  const update = useMutation({
    mutationFn: (body: Parameters<typeof lenderApi.updateMember>[1]) =>
      lenderApi.updateMember(manage!.id, body),
    onSuccess: () => (refresh(), setManage(null)),
  });
  const list = team.data ?? [];
  return (
    <>
      <PageHeader
        title="Team and roles"
        subtitle="Roles limit what each person can see and do. Borrower data access is always logged."
        actions={
          <Button onClick={() => (send.reset(), setName(''), setEmail(''), setInvite(true))}>
            Invite member
          </Button>
        }
      />
      {send.isSuccess && <Banner tone="success">{`Invite sent to ${send.data.email}.`}</Banner>}
      {resend.isSuccess && <Banner tone="success">{resend.data.message}</Banner>}
      <div className="grid gap-4 md:grid-cols-3">
        {roles.map((r) => (
          <div key={r} className="rounded-card border border-border-subtle bg-surface-primary p-5">
            <div className="flex items-center justify-between">
              <p className="font-semibold">{lenderRoleLabel[r]}</p>
              <span className="text-xs text-text-muted">{`${list.filter((m) => m.role === r).length} members`}</span>
            </div>
            <p className="mt-1 text-sm font-medium text-brand-accent">{roleInfo[r].access}</p>
            <p className="mt-1 text-sm text-text-secondary">{roleInfo[r].body}</p>
          </div>
        ))}
      </div>
      <Panel title="Members" flush>
        {team.isPending ? (
          <Skeleton className="m-5 h-40" />
        ) : (
          <DataTable
            caption="Team members"
            rows={list}
            rowKey={(m) => m.id}
            columns={[
              {
                key: 'm',
                label: 'Member',
                render: (m) => (
                  <span className="flex items-center gap-3">
                    <Avatar name={m.name} size={32} />
                    <span>
                      <span className="block font-medium text-text-primary">{m.name}</span>
                      <span className="block text-xs text-text-muted">{m.email}</span>
                    </span>
                  </span>
                ),
              },
              {
                key: 'r',
                label: 'Role',
                render: (m) => (
                  <Badge tone={m.role === 'administrator' ? 'info' : 'neutral'}>
                    {lenderRoleLabel[m.role]}
                  </Badge>
                ),
              },
              {
                key: 's',
                label: 'Status',
                render: (m) => <Badge tone={status[m.status].tone}>{status[m.status].label}</Badge>,
              },
              {
                key: 'l',
                label: 'Last active',
                render: (m) =>
                  m.id === me.id ? 'Now' : m.lastActiveAt ? ago(m.lastActiveAt) : 'Not yet',
              },
              {
                key: 'a',
                label: 'Action',
                render: (m) =>
                  m.id === me.id ? (
                    <span className="text-text-muted">You</span>
                  ) : m.status === 'invited' ? (
                    <button
                      type="button"
                      className="font-medium text-brand-accent hover:underline"
                      onClick={() => resend.mutate(m.id)}
                    >
                      Resend invite
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="font-medium text-brand-accent hover:underline"
                      onClick={() => (update.reset(), setNewRole(m.role), setManage(m))}
                    >
                      Manage
                    </button>
                  ),
              },
            ]}
          />
        )}
      </Panel>
      <Modal
        open={invite}
        title="Invite a member"
        onClose={() => setInvite(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setInvite(false)}>
              Cancel
            </Button>
            <Button disabled={!email} loading={send.isPending} onClick={() => send.mutate()}>
              Send invite
            </Button>
          </>
        }
      >
        {send.isError && <Banner tone="danger">{errorMessage(send.error)}</Banner>}
        <Field label="Full name (optional)" htmlFor="iname">
          <Input id="iname" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Work email" htmlFor="iemail" hint="They receive a secure sign-up link">
          <Input
            id="iemail"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label="Role" htmlFor="irole" hint={roleInfo[role].body}>
          <Select id="irole" value={role} onChange={(e) => setRole(e.target.value as LenderRole)}>
            {roles.map((r) => (
              <option key={r} value={r}>
                {lenderRoleLabel[r]}
              </option>
            ))}
          </Select>
        </Field>
      </Modal>
      <Modal
        open={!!manage}
        title={manage ? `Manage ${manage.name}` : ''}
        onClose={() => setManage(null)}
        footer={
          manage && (
            <>
              <Button
                variant="outline"
                onClick={() =>
                  update.mutate({ status: manage.status === 'disabled' ? 'active' : 'disabled' })
                }
              >
                {manage.status === 'disabled' ? 'Restore access' : 'Remove access'}
              </Button>
              <Button loading={update.isPending} onClick={() => update.mutate({ role: newRole })}>
                Save role
              </Button>
            </>
          )
        }
      >
        {update.isError && <Banner tone="danger">{errorMessage(update.error)}</Banner>}
        <Field label="Role" htmlFor="mrole" hint={roleInfo[newRole].body}>
          <Select
            id="mrole"
            value={newRole}
            onChange={(e) => setNewRole(e.target.value as LenderRole)}
          >
            {roles.map((r) => (
              <option key={r} value={r}>
                {lenderRoleLabel[r]}
              </option>
            ))}
          </Select>
        </Field>
      </Modal>
    </>
  );
}

export default function TeamPage() {
  return (
    <LenderShell area="team" title="Team and roles" breadcrumb={['Account', 'Team and roles']}>
      <Team />
    </LenderShell>
  );
}
