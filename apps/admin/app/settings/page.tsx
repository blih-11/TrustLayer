'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminRoleLabel, type AdminRole } from '@trustlayer/types';
import {
  Avatar,
  Badge,
  Banner,
  Button,
  DataTable,
  PageHeader,
  Panel,
  Select,
  Skeleton,
} from '@trustlayer/ui-web';
import { adminApi, errorMessage } from '../../lib/api';
import { ago } from '../../lib/format';
import { aq } from '../../lib/hooks';
import { AdminShell } from '../../lib/Shell';
import { useMe } from '../../lib/session';

/** Settings: staff access (super administrator only) */
function Settings() {
  const { staff: me } = useMe();
  const qc = useQueryClient();
  const staff = useQuery({ queryKey: aq.staff, queryFn: adminApi.staff });
  const update = useMutation({
    mutationFn: ({ id, ...b }: { id: string; role?: AdminRole; status?: 'active' | 'disabled' }) =>
      adminApi.updateStaff(id, b),
    onSuccess: () => qc.invalidateQueries({ queryKey: aq.staff }),
  });
  return (
    <>
      <PageHeader
        title="Settings"
        subtitle="Staff access to the console. Two-step verification is required for everyone and cannot be turned off."
      />
      {update.isError && <Banner tone="danger">{errorMessage(update.error)}</Banner>}
      {update.isSuccess && <Banner tone="success">Saved. The change is in the audit log.</Banner>}
      <Panel title="Staff" flush>
        {staff.isPending ? (
          <Skeleton className="m-5 h-40" />
        ) : (
          <DataTable
            caption="Staff"
            rows={staff.data ?? []}
            rowKey={(s) => s.id}
            columns={[
              {
                key: 'n',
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
                key: 'r',
                label: 'Role',
                render: (s) =>
                  s.id === me.id ? (
                    adminRoleLabel[s.role]
                  ) : (
                    <Select
                      aria-label={`Role for ${s.name}`}
                      value={s.role}
                      onChange={(e) =>
                        update.mutate({ id: s.id, role: e.target.value as AdminRole })
                      }
                      className="w-auto! py-1.5"
                    >
                      {(Object.keys(adminRoleLabel) as AdminRole[]).map((r) => (
                        <option key={r} value={r}>
                          {adminRoleLabel[r]}
                        </option>
                      ))}
                    </Select>
                  ),
              },
              {
                key: 's',
                label: 'Status',
                render: (s) => (
                  <Badge tone={s.status === 'active' ? 'success' : 'neutral'}>
                    {s.status === 'active' ? 'Active' : 'Disabled'}
                  </Badge>
                ),
              },
              {
                key: 'l',
                label: 'Last active',
                render: (s) => (s.lastActiveAt ? ago(s.lastActiveAt) : 'Never'),
              },
              {
                key: 'a',
                label: 'Action',
                render: (s) =>
                  s.id === me.id ? (
                    <span className="text-text-muted">You</span>
                  ) : (
                    <Button
                      variant="link"
                      size="sm"
                      onClick={() =>
                        update.mutate({
                          id: s.id,
                          status: s.status === 'active' ? 'disabled' : 'active',
                        })
                      }
                    >
                      {s.status === 'active' ? 'Disable' : 'Enable'}
                    </Button>
                  ),
              },
            ]}
          />
        )}
      </Panel>
    </>
  );
}

export default function SettingsPage() {
  return (
    <AdminShell area="settings" title="Settings" breadcrumb={['Settings']}>
      <Settings />
    </AdminShell>
  );
}
