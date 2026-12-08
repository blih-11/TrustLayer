'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { adminCan } from '@trustlayer/types';
import {
  Badge,
  Banner,
  Button,
  DataTable,
  PageHeader,
  Panel,
  ShareBars,
  Skeleton,
  StatGroup,
} from '@trustlayer/ui-web';
import { adminApi, errorMessage } from '../lib/api';
import { aq, useOverview } from '../lib/hooks';
import { AdminShell } from '../lib/Shell';
import { useMe } from '../lib/session';
import { nairaShort } from '../lib/format';

const age = (h: number) => (h < 24 ? `${h} h` : `${Math.round(h / 24)} d`);

/** AD1 Overview (operations) · AD1-risk · AD1-super · AD1-a some figures did not load */
function Overview() {
  const { staff } = useMe();
  const o = useOverview();
  const riskOk = adminCan(staff.role, 'risk');
  const risk = useQuery({ queryKey: aq.risk, queryFn: adminApi.risk, enabled: riskOk });
  const fin = useQuery({
    queryKey: aq.finance,
    queryFn: adminApi.finance,
    enabled: adminCan(staff.role, 'finance'),
  });
  const c = o.data?.counts;
  const failed = [
    o.isError && 'work queue',
    risk.isError && 'risk',
    fin.isError && 'finance',
  ].filter(Boolean);
  return (
    <>
      <PageHeader
        title="Overview"
        subtitle={
          staff.role === 'risk_finance'
            ? 'Exposure, collections and settlements waiting for your approval.'
            : 'Work that needs attention across hospitals, institutions and the loan book.'
        }
      />
      {failed.length > 0 && (
        <Banner
          tone="warning"
          title="Some figures did not load"
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => (o.refetch(), risk.refetch(), fin.refetch())}
            >
              Retry
            </Button>
          }
        >
          {`The ${failed.join(' and ')} figures are unavailable. Everything else is current. ${errorMessage(o.error ?? risk.error ?? fin.error)}`}
        </Banner>
      )}
      {!c ? (
        !o.isError && <Skeleton className="h-60 w-full" />
      ) : (
        <>
          {staff.role !== 'risk_finance' && (
            <StatGroup
              stats={[
                {
                  label: 'Applications to review',
                  value: c.applicationsToReview,
                  href: '/applications',
                },
                {
                  label: 'Escalated',
                  value: c.escalated,
                  trend: c.escalated ? 'Needs a senior decision' : 'None',
                  href: '/applications?status=escalated',
                },
                {
                  label: 'Settlements to approve',
                  value: c.settlementsToApprove,
                  href: '/settlements',
                },
                {
                  label: 'Failed settlements',
                  value: c.failedSettlements,
                  trend: c.failedSettlements ? 'Investigate' : 'None',
                  href: '/settlements?status=failed',
                },
              ]}
            />
          )}
          <StatGroup
            size="md"
            stats={[
              {
                label: 'Overdue accounts',
                value: c.overdueAccounts,
                trend: `Portfolio at risk ${c.par}%`,
                href: '/repayments',
              },
              ...(staff.role === 'risk_finance'
                ? [
                    {
                      label: 'Settlements to approve',
                      value: c.settlementsToApprove,
                      href: '/settlements',
                    },
                    {
                      label: 'Outstanding financing',
                      value: risk.data ? nairaShort(risk.data.outstanding) : '—',
                      trend: risk.data ? `${risk.data.activeAccounts} active accounts` : undefined,
                      href: '/risk',
                    },
                    {
                      label: 'Collected to date',
                      value: fin.data ? nairaShort(fin.data.collected) : '—',
                      href: '/finance',
                    },
                  ]
                : [
                    {
                      label: 'Hospital applications',
                      value: c.hospitalApplications,
                      href: '/hospitals',
                    },
                    {
                      label: 'Institution applications',
                      value: c.institutionApplications,
                      href: '/institutions',
                    },
                    { label: 'Open disputes', value: c.openDisputes, trend: 'Oldest: 2 days' },
                  ]),
            ]}
          />
          {riskOk && risk.data && risk.data.breaches.length > 0 && (
            <Banner
              tone="danger"
              title="Risk limit breached"
              action={
                <Link
                  href="/risk"
                  className="text-sm font-medium text-brand-accent hover:underline"
                >
                  Open risk
                </Link>
              }
            >
              {risk.data.breaches.join('. ')}
            </Banner>
          )}
          <div className={riskOk ? 'grid items-start gap-6 xl:grid-cols-[1fr_360px]' : ''}>
            <Panel
              title="Priority queue"
              flush
              action={
                <Link
                  href="/applications"
                  className="text-sm font-medium text-brand-accent hover:underline"
                >
                  View all
                </Link>
              }
            >
              <DataTable
                caption="Priority queue"
                rows={o.data!.queue.filter(
                  (q) => staff.role !== 'risk_finance' || !q.type.startsWith('Hospital'),
                )}
                rowKey={(q) => q.id}
                empty="Nothing needs attention."
                columns={[
                  {
                    key: 'item',
                    label: 'Item',
                    render: (q) => (
                      <Link
                        href={q.href}
                        className="font-medium text-text-primary hover:text-brand-accent"
                      >
                        {q.item}
                      </Link>
                    ),
                  },
                  { key: 'type', label: 'Type', render: (q) => q.type },
                  { key: 'age', label: 'Age', render: (q) => age(q.ageHours) },
                  {
                    key: 'owner',
                    label: 'Owner',
                    render: (q) => (q.owner ? q.owner : <Badge>Unassigned</Badge>),
                  },
                  {
                    key: 'act',
                    label: 'Action',
                    render: (q) => (
                      <Link href={q.href} className="font-medium text-brand-accent hover:underline">
                        Open
                      </Link>
                    ),
                  },
                ]}
              />
            </Panel>
            {riskOk && risk.data && (
              <Panel title="Concentration by hospital">
                <ShareBars
                  total={100}
                  showPercent={false}
                  items={risk.data.byHospital.map((h) => ({
                    label: h.label,
                    value: h.share,
                    display: `${h.share}%`,
                    color: 'bg-brand-accent',
                  }))}
                />
              </Panel>
            )}
          </div>
        </>
      )}
    </>
  );
}

export default function OverviewPage() {
  return (
    <AdminShell area="overview" title="Overview" breadcrumb={['Overview']}>
      <Overview />
    </AdminShell>
  );
}
