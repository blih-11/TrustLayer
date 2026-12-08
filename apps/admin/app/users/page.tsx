'use client';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { SearchX } from 'lucide-react';
import {
  Badge,
  Banner,
  DataTable,
  EmptyState,
  Input,
  PageHeader,
  Panel,
  Skeleton,
} from '@trustlayer/ui-web';
import { adminApi, errorMessage } from '../../lib/api';
import { ago } from '../../lib/format';
import { aq } from '../../lib/hooks';
import { AdminShell } from '../../lib/Shell';

/** AD2 Users · AD2-b no results */
function Users() {
  const router = useRouter();
  const initial = useSearchParams().get('q') ?? '';
  const [q, setQ] = useState(initial);
  const [term, setTerm] = useState(initial);
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const users = useQuery({ queryKey: aq.users(term), queryFn: () => adminApi.users(term) });
  return (
    <>
      <PageHeader
        title="Users"
        subtitle="Consumers on TrustLayer Credit and Healthcare. Contact details are masked; every profile view is logged."
      />
      {users.isError && <Banner tone="danger">{errorMessage(users.error)}</Banner>}
      <Panel
        flush
        title={
          <Input
            aria-label="Search users"
            placeholder="Search by name, phone or user ID"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="max-w-80"
          />
        }
      >
        {users.isPending ? (
          <Skeleton className="m-5 h-40" />
        ) : users.data!.length === 0 ? (
          <EmptyState
            Icon={SearchX}
            title="No users match"
            body={`Nothing found for "${term}". Check the spelling, or search by the last digits of the phone number.`}
          />
        ) : (
          <DataTable
            caption="Users"
            rows={users.data!}
            rowKey={(u) => u.id}
            onRowClick={(u) => router.push(`/users/${u.id}`)}
            columns={[
              {
                key: 'name',
                label: 'Name',
                render: (u) => <span className="font-medium text-text-primary">{u.name}</span>,
              },
              {
                key: 'phone',
                label: 'Phone',
                render: (u) => <span className="font-mono text-xs">{u.maskedPhone}</span>,
              },
              {
                key: 'spaces',
                label: 'Spaces',
                render: (u) =>
                  u.spaces.map((s) => (s === 'credit' ? 'Credit' : 'Healthcare')).join(', '),
              },
              {
                key: 'id',
                label: 'Identity',
                render: (u) => (
                  <Badge
                    tone={
                      u.identity === 'full'
                        ? 'success'
                        : u.identity === 'in_review'
                          ? 'info'
                          : 'neutral'
                    }
                  >
                    {u.identity === 'full'
                      ? 'Full'
                      : u.identity === 'in_review'
                        ? 'In review'
                        : 'Basic'}
                  </Badge>
                ),
              },
              {
                key: 'status',
                label: 'Status',
                render: (u) => (
                  <Badge tone={u.status === 'active' ? 'success' : 'danger'}>
                    {u.status === 'active' ? 'Active' : 'Suspended'}
                  </Badge>
                ),
              },
              { key: 'last', label: 'Last active', render: (u) => ago(u.lastActiveAt) },
            ]}
          />
        )}
      </Panel>
    </>
  );
}

export default function UsersPage() {
  return (
    <AdminShell area="users" title="Users" breadcrumb={['Users']}>
      <Suspense>
        <Users />
      </Suspense>
    </AdminShell>
  );
}
