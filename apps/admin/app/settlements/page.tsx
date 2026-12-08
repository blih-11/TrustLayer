'use client';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AdminSettlement } from '@trustlayer/types';
import { Badge, Banner, DataTable, Input, PageHeader, Skeleton, Tabs } from '@trustlayer/ui-web';
import { adminApi, errorMessage } from '../../lib/api';
import { ago, naira } from '../../lib/format';
import { aq, useCan, useSettlements } from '../../lib/hooks';
import { AdminShell } from '../../lib/Shell';
import { settlementStatus } from '../../lib/status';

type Tab = 'approve' | 'failed' | 'all';
const conditionsMet = (s: AdminSettlement) => Object.values(s.conditions).every(Boolean);

/** AD8 Settlements */
function Settlements() {
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const canApprove = useCan('approveSettlement');
  const list = useSettlements();
  const [tab, setTab] = useState<Tab>(params.get('status') === 'failed' ? 'failed' : 'approve');
  const [q, setQ] = useState(params.get('q') ?? '');
  const approve = useMutation({
    mutationFn: adminApi.approveSettlement,
    onSuccess: () => (
      qc.invalidateQueries({ queryKey: aq.settlements }),
      qc.invalidateQueries({ queryKey: aq.overview })
    ),
  });
  const all = list.data ?? [];
  const inTab = (t: Tab) =>
    all.filter((s) =>
      t === 'all'
        ? true
        : t === 'approve'
          ? s.status === 'awaiting_approval'
          : ['failed', 'investigating'].includes(s.status),
    );
  const rows = inTab(tab).filter(
    (s) => !q || `${s.txRef} ${s.requestRef} ${s.hospital}`.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <>
      <PageHeader
        title="Settlements"
        subtitle="Pay hospitals for approved financing once every condition is met. Approval needs the risk and finance role."
      />
      {(list.isError || approve.isError) && (
        <Banner tone="danger">{errorMessage(list.error ?? approve.error)}</Banner>
      )}
      {approve.isSuccess && (
        <Banner tone="success">{`${approve.data.txRef} sent to the bank. It settles in a few seconds in the demo.`}</Banner>
      )}
      <section className="overflow-hidden rounded-card border border-border-subtle bg-surface-primary">
        <div className="px-4 pt-2">
          <Tabs
            label="Status"
            value={tab}
            onChange={setTab}
            tabs={[
              { value: 'approve', label: 'To approve', count: inTab('approve').length },
              { value: 'failed', label: 'Failed', count: inTab('failed').length },
              { value: 'all', label: 'All', count: all.length },
            ]}
          />
        </div>
        <div className="p-4">
          <Input
            aria-label="Search settlements"
            placeholder="Search transaction, request or hospital"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="max-w-80"
          />
        </div>
        {list.isPending ? (
          <Skeleton className="m-5 h-40" />
        ) : (
          <DataTable
            caption="Settlements"
            rows={rows}
            rowKey={(s) => s.id}
            onRowClick={(s) => router.push(`/settlements/${s.id}`)}
            empty="Nothing here."
            columns={[
              {
                key: 'tx',
                label: 'Transaction',
                render: (s) => (
                  <span className="font-mono text-xs text-text-primary">{s.txRef}</span>
                ),
              },
              { key: 'req', label: 'Request', render: (s) => s.requestRef },
              { key: 'h', label: 'Hospital', render: (s) => s.hospital },
              { key: 'a', label: 'Amount', render: (s) => naira(s.amount) },
              {
                key: 'c',
                label: 'Conditions',
                render: (s) =>
                  conditionsMet(s) ? (
                    <Badge tone="success">All met</Badge>
                  ) : (
                    <Badge tone="warning">{`${Object.values(s.conditions).filter(Boolean).length} of 3 met`}</Badge>
                  ),
              },
              {
                key: 's',
                label: 'Status',
                render: (s) => (
                  <Badge tone={settlementStatus[s.status].tone}>
                    {settlementStatus[s.status].label}
                  </Badge>
                ),
              },
              { key: 'age', label: 'Created', render: (s) => ago(s.createdAt) },
              {
                key: 'act',
                label: 'Action',
                render: (s) =>
                  s.status === 'awaiting_approval' && canApprove && conditionsMet(s) ? (
                    <button
                      type="button"
                      className="font-medium text-brand-accent hover:underline disabled:opacity-50"
                      disabled={approve.isPending}
                      onClick={(e) => (e.stopPropagation(), approve.mutate(s.id))}
                    >
                      Approve
                    </button>
                  ) : (
                    <span className="font-medium text-brand-accent">Open</span>
                  ),
              },
            ]}
          />
        )}
      </section>
    </>
  );
}

export default function SettlementsPage() {
  return (
    <AdminShell area="settlements" title="Settlements" breadcrumb={['Settlements']}>
      <Suspense>
        <Settlements />
      </Suspense>
    </AdminShell>
  );
}
