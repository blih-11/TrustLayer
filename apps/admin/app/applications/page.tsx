'use client';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import type { AdminApplication } from '@trustlayer/types';
import { Badge, Banner, DataTable, Input, PageHeader, Skeleton, Tabs } from '@trustlayer/ui-web';
import { adminApi, errorMessage } from '../../lib/api';
import { ago, naira } from '../../lib/format';
import { aq } from '../../lib/hooks';
import { AdminShell } from '../../lib/Shell';
import { applicationStatus, recommendation } from '../../lib/status';

type Tab = 'open' | AdminApplication['status'] | 'all';

/** AD6 Applications */
function Applications() {
  const router = useRouter();
  const params = useSearchParams();
  const apps = useQuery({ queryKey: aq.applications, queryFn: adminApi.applications });
  const [tab, setTab] = useState<Tab>((params.get('status') as Tab) ?? 'open');
  const [q, setQ] = useState(params.get('q') ?? '');
  const all = apps.data ?? [];
  const inTab = (t: Tab) =>
    all.filter((a) =>
      t === 'all'
        ? true
        : t === 'open'
          ? ['under_review', 'escalated', 'more_information'].includes(a.status)
          : a.status === t,
    );
  const rows = inTab(tab).filter(
    (a) =>
      !q || `${a.reference} ${a.hospital} ${a.patientRef}`.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <>
      <PageHeader
        title="Applications"
        subtitle="Healthcare financing requests waiting for a staff decision. AI recommendations are advice only."
      />
      {apps.isError && <Banner tone="danger">{errorMessage(apps.error)}</Banner>}
      <section className="overflow-hidden rounded-card border border-border-subtle bg-surface-primary">
        <div className="px-4 pt-2">
          <Tabs
            label="Status"
            value={tab}
            onChange={setTab}
            tabs={(['open', 'escalated', 'approved', 'declined', 'all'] as Tab[]).map((t) => ({
              value: t,
              label:
                t === 'open'
                  ? 'Open'
                  : t === 'all'
                    ? 'All'
                    : applicationStatus[t as AdminApplication['status']].label,
              count: inTab(t).length,
            }))}
          />
        </div>
        <div className="p-4">
          <Input
            aria-label="Search applications"
            placeholder="Search reference, hospital or patient"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="max-w-80"
          />
        </div>
        {apps.isPending ? (
          <Skeleton className="m-5 h-40" />
        ) : (
          <DataTable
            caption="Applications"
            rows={rows}
            rowKey={(a) => a.id}
            onRowClick={(a) => router.push(`/applications/${a.id}`)}
            empty="No applications here."
            columns={[
              {
                key: 'ref',
                label: 'Reference',
                render: (a) => <span className="font-medium text-text-primary">{a.reference}</span>,
              },
              { key: 'h', label: 'Hospital', render: (a) => a.hospital },
              { key: 'f', label: 'Financed', render: (a) => naira(a.financed) },
              {
                key: 'ai',
                label: 'AI recommendation',
                render: (a) => (
                  <Badge
                    tone={recommendation[a.ai.recommendation].tone}
                  >{`${recommendation[a.ai.recommendation].label} · ${a.ai.confidence}%`}</Badge>
                ),
              },
              {
                key: 's',
                label: 'Status',
                render: (a) => (
                  <Badge tone={applicationStatus[a.status].tone}>
                    {applicationStatus[a.status].label}
                  </Badge>
                ),
              },
              { key: 'o', label: 'Owner', render: (a) => a.owner ?? <Badge>Unassigned</Badge> },
              { key: 'age', label: 'Submitted', render: (a) => ago(a.submittedAt) },
            ]}
          />
        )}
      </section>
    </>
  );
}

export default function ApplicationsPage() {
  return (
    <AdminShell area="applications" title="Applications" breadcrumb={['Applications']}>
      <Suspense>
        <Applications />
      </Suspense>
    </AdminShell>
  );
}
