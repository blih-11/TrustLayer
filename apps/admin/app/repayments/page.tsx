'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import type { RepaymentAccount } from '@trustlayer/types';
import {
  Badge,
  Banner,
  DataTable,
  PageHeader,
  Panel,
  Skeleton,
  StatGroup,
  Tabs,
} from '@trustlayer/ui-web';
import { adminApi, errorMessage } from '../../lib/api';
import { dayLabel, naira, nairaShort } from '../../lib/format';
import { aq } from '../../lib/hooks';
import { AdminShell } from '../../lib/Shell';
import { repaymentStatus } from '../../lib/status';

/** AD9 Repayments */
function Repayments() {
  const router = useRouter();
  const list = useQuery({ queryKey: aq.repayments, queryFn: adminApi.repayments });
  const [tab, setTab] = useState<'overdue' | 'all'>('overdue');
  const all = list.data ?? [];
  const overdue = all.filter((r) => r.status === 'overdue');
  const rows = [...(tab === 'overdue' ? overdue : all)].sort(
    (a, b) => b.daysOverdue - a.daysOverdue,
  );
  const bucket = (r: RepaymentAccount) =>
    r.daysOverdue > 30
      ? '30+ days'
      : r.daysOverdue > 7
        ? '8–30 days'
        : r.daysOverdue > 0
          ? '1–7 days'
          : '—';
  return (
    <>
      <PageHeader
        title="Repayments"
        subtitle="Collections across all financing plans. Contact patients early and agree arrangements before accounts go 30 days overdue."
      />
      {list.isError && <Banner tone="danger">{errorMessage(list.error)}</Banner>}
      {!list.data ? (
        <Skeleton className="h-60 w-full" />
      ) : (
        <>
          <StatGroup
            size="md"
            stats={[
              { label: 'Active plans', value: all.filter((r) => r.status !== 'repaid').length },
              {
                label: 'Outstanding',
                value: nairaShort(all.reduce((s, r) => s + r.outstanding, 0)),
              },
              {
                label: 'Overdue accounts',
                value: overdue.length,
                trend: nairaShort(overdue.reduce((s, r) => s + r.outstanding, 0)),
              },
              {
                label: '30+ days overdue',
                value: overdue.filter((r) => r.daysOverdue > 30).length,
                trend: 'Counts towards portfolio at risk',
              },
            ]}
          />
          <Panel
            flush
            title={
              <Tabs
                label="Filter"
                value={tab}
                onChange={setTab}
                tabs={[
                  { value: 'overdue', label: 'Overdue', count: overdue.length },
                  { value: 'all', label: 'All', count: all.length },
                ]}
              />
            }
          >
            <DataTable
              caption="Repayment accounts"
              rows={rows}
              rowKey={(r) => r.id}
              onRowClick={(r) => router.push(`/repayments/${r.id}`)}
              empty="No overdue accounts."
              columns={[
                {
                  key: 'ref',
                  label: 'Account',
                  render: (r) => (
                    <span className="font-medium text-text-primary">{r.reference}</span>
                  ),
                },
                { key: 'p', label: 'Patient', render: (r) => r.patientRef },
                { key: 'h', label: 'Hospital', render: (r) => r.hospital },
                { key: 'o', label: 'Outstanding', render: (r) => naira(r.outstanding) },
                {
                  key: 'n',
                  label: 'Next due',
                  render: (r) => (r.nextDue ? dayLabel(r.nextDue) : '—'),
                },
                { key: 'd', label: 'Overdue', render: (r) => bucket(r) },
                {
                  key: 's',
                  label: 'Status',
                  render: (r) => (
                    <Badge tone={repaymentStatus[r.status].tone}>
                      {repaymentStatus[r.status].label}
                    </Badge>
                  ),
                },
              ]}
            />
          </Panel>
        </>
      )}
    </>
  );
}

export default function RepaymentsPage() {
  return (
    <AdminShell area="repayments" title="Repayments" breadcrumb={['Repayments']}>
      <Repayments />
    </AdminShell>
  );
}
