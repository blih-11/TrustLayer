'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hospitalRoleLabel, type HospitalRole, type HospitalStaff } from '@trustlayer/types';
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
  Tabs,
  type Tone,
} from '@trustlayer/ui-web';
import { ago } from '../../../../lib/format';
import { errorMessage, hospitalApi } from '../../../../lib/hospital/api';
import { hq } from '../../../../lib/hospital/hooks';
import { HospitalShell } from '../../../../lib/hospital/Shell';
import { useMe } from '../../../../lib/hospital/session';

const roles = Object.keys(hospitalRoleLabel) as HospitalRole[];
const roleTone: Record<HospitalRole, Tone> = {
  administrator: 'info',
  finance_officer: 'neutral',
  front_desk: 'neutral',
  medical_staff: 'neutral',
};
const roleHelp: Record<HospitalRole, string> = {
  administrator: 'Everything, including staff, profile and agreement',
  finance_officer: 'Settlements, reports and request status',
  front_desk: 'Create requests and follow up with patients',
  medical_staff: 'Treatment and billing details only',
};
const statusBadge: Record<HospitalStaff['status'], { label: string; tone: Tone }> = {
  active: { label: 'Active', tone: 'success' },
  invited: { label: 'Invited', tone: 'warning' },
  disabled: { label: 'Disabled', tone: 'neutral' },
};

/** HP13 Staff and branches */
function Staff() {
  const { staff: me, hospital } = useMe();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'staff' | 'branches' | 'activity'>('staff');
  const staff = useQuery({ queryKey: hq.staff, queryFn: hospitalApi.staff });
  const activity = useQuery({
    queryKey: hq.activity,
    queryFn: hospitalApi.activity,
    enabled: tab === 'activity',
  });
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<HospitalRole | ''>('');
  const [branchId, setBranchId] = useState('');
  const [editing, setEditing] = useState<HospitalStaff | null>(null);
  const [editRole, setEditRole] = useState<HospitalRole>('front_desk');
  const [editBranch, setEditBranch] = useState('');
  const branchName = (id: string | null) =>
    id ? (hospital.branches.find((b) => b.id === id)?.name ?? '—') : 'All';
  const refresh = () => {
    qc.invalidateQueries({ queryKey: hq.staff });
    qc.invalidateQueries({ queryKey: hq.activity });
  };
  const invite = useMutation({
    mutationFn: () =>
      hospitalApi.inviteStaff({
        email: email.trim(),
        role: role as HospitalRole,
        branchId: branchId || null,
      }),
    onSuccess: () => (refresh(), setEmail(''), setRole(''), setBranchId('')),
  });
  const resend = useMutation({ mutationFn: hospitalApi.resendInvite });
  const update = useMutation({
    mutationFn: (body: Parameters<typeof hospitalApi.updateStaff>[1]) =>
      hospitalApi.updateStaff(editing!.id, body),
    onSuccess: () => (refresh(), setEditing(null)),
  });
  const open = (s: HospitalStaff) => {
    update.reset();
    setEditing(s);
    setEditRole(s.role);
    setEditBranch(s.branchId ?? '');
  };
  const list = staff.data ?? [];

  return (
    <>
      <PageHeader
        title="Staff and branches"
        subtitle="Invite staff, assign roles and manage branch access."
        actions={
          <Button
            variant="outline"
            onClick={() => (setTab('staff'), document.getElementById('invite-email')?.focus())}
          >
            Invite staff
          </Button>
        }
      />
      <Tabs
        label="Staff and branches"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'staff', label: 'Staff', count: list.length },
          { value: 'branches', label: 'Branches', count: hospital.branches.length },
          { value: 'activity', label: 'Activity' },
        ]}
      />
      {resend.isSuccess && <Banner tone="success">{resend.data.message}</Banner>}
      {tab === 'staff' && (
        <div className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
          <Panel flush>
            <DataTable
              caption="Staff"
              rows={list}
              rowKey={(s) => s.id}
              columns={[
                {
                  key: 'name',
                  label: 'Name',
                  render: (s) => (
                    <span className="flex items-center gap-3">
                      <Avatar name={s.name} size={32} />
                      <span>
                        <span className="block font-medium text-text-primary">{s.name}</span>
                        <span className="block text-xs text-text-muted">{s.email}</span>
                      </span>
                    </span>
                  ),
                },
                {
                  key: 'role',
                  label: 'Role',
                  render: (s) => <Badge tone={roleTone[s.role]}>{hospitalRoleLabel[s.role]}</Badge>,
                },
                { key: 'branch', label: 'Branch', render: (s) => branchName(s.branchId) },
                {
                  key: 'status',
                  label: 'Status',
                  render: (s) => (
                    <Badge tone={statusBadge[s.status].tone}>{statusBadge[s.status].label}</Badge>
                  ),
                },
                {
                  key: 'action',
                  label: 'Action',
                  render: (s) =>
                    s.status === 'invited' ? (
                      <button
                        type="button"
                        className="font-medium text-brand-accent hover:underline"
                        onClick={() => resend.mutate(s.id)}
                      >
                        Resend
                      </button>
                    ) : s.id === me.id ? (
                      <span className="text-text-muted">You</span>
                    ) : (
                      <button
                        type="button"
                        className="font-medium text-brand-accent hover:underline"
                        onClick={() => open(s)}
                      >
                        Manage
                      </button>
                    ),
                },
              ]}
            />
          </Panel>
          <Panel title="Invite staff">
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                invite.mutate();
              }}
            >
              {invite.isError && <Banner tone="danger">{errorMessage(invite.error)}</Banner>}
              {invite.isSuccess && (
                <Banner tone="success">{`Invite sent to ${invite.data.email}.`}</Banner>
              )}
              <Field label="Email" htmlFor="invite-email" hint="They receive a secure sign-up link">
                <Input
                  id="invite-email"
                  type="email"
                  placeholder="name@hospital.example"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              <Field
                label="Role"
                htmlFor="invite-role"
                hint={role ? roleHelp[role] : 'Controls what they can see'}
              >
                <Select
                  id="invite-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as HospitalRole)}
                >
                  <option value="">Select role</option>
                  {roles.map((r) => (
                    <option key={r} value={r}>
                      {hospitalRoleLabel[r]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Branch" htmlFor="invite-branch" hint="Limits access to one branch">
                <Select
                  id="invite-branch"
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                >
                  <option value="">All branches</option>
                  {hospital.branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Button type="submit" disabled={!email || !role} loading={invite.isPending}>
                Send invite
              </Button>
            </form>
          </Panel>
        </div>
      )}
      {tab === 'branches' && (
        <Panel flush>
          <DataTable
            caption="Branches"
            rows={hospital.branches}
            rowKey={(b) => b.id}
            columns={[
              {
                key: 'name',
                label: 'Branch',
                render: (b) => <span className="font-medium text-text-primary">{b.name}</span>,
              },
              { key: 'address', label: 'Address', render: (b) => b.address },
              {
                key: 'staff',
                label: 'Staff',
                render: (b) =>
                  list.filter((s) => s.branchId === b.id || s.branchId === null).length,
              },
            ]}
          />
          <p className="px-5 py-4 text-sm text-text-muted">
            To add or close a branch, request a change from Hospital profile. TrustLayer verifies
            new branches.
          </p>
        </Panel>
      )}
      {tab === 'activity' && (
        <Panel flush>
          <DataTable
            caption="Staff activity"
            rows={activity.data ?? []}
            rowKey={(a) => a.id}
            empty={activity.isPending ? 'Loading…' : 'No activity yet.'}
            columns={[
              {
                key: 'who',
                label: 'Who',
                render: (a) => <span className="font-medium text-text-primary">{a.who}</span>,
              },
              { key: 'what', label: 'What', render: (a) => a.what },
              { key: 'when', label: 'When', render: (a) => ago(a.at) },
            ]}
          />
        </Panel>
      )}
      <Modal
        open={!!editing}
        title={editing ? `Manage ${editing.name}` : ''}
        onClose={() => setEditing(null)}
        footer={
          editing && (
            <>
              <Button
                variant="outline"
                loading={update.isPending && update.variables?.status !== undefined}
                onClick={() =>
                  update.mutate({ status: editing.status === 'disabled' ? 'active' : 'disabled' })
                }
              >
                {editing.status === 'disabled' ? 'Restore access' : 'Remove access'}
              </Button>
              <Button
                loading={update.isPending && update.variables?.role !== undefined}
                onClick={() => update.mutate({ role: editRole, branchId: editBranch || null })}
              >
                Save changes
              </Button>
            </>
          )
        }
      >
        {editing && (
          <>
            <p className="text-sm text-text-secondary">{editing.email}</p>
            {update.isError && <Banner tone="danger">{errorMessage(update.error)}</Banner>}
            <Field label="Role" htmlFor="edit-role" hint={roleHelp[editRole]}>
              <Select
                id="edit-role"
                value={editRole}
                onChange={(e) => setEditRole(e.target.value as HospitalRole)}
              >
                {roles.map((r) => (
                  <option key={r} value={r}>
                    {hospitalRoleLabel[r]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Branch" htmlFor="edit-branch">
              <Select
                id="edit-branch"
                value={editBranch}
                onChange={(e) => setEditBranch(e.target.value)}
              >
                <option value="">All branches</option>
                {hospital.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </Field>
          </>
        )}
      </Modal>
    </>
  );
}

export default function StaffPage() {
  return (
    <HospitalShell
      area="staff"
      title="Staff and branches"
      breadcrumb={['Administration', 'Staff and branches']}
    >
      <Staff />
    </HospitalShell>
  );
}
