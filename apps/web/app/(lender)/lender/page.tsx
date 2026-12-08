'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import type { Assessment } from '@trustlayer/types';
import {
  AreaChart,
  Avatar,
  Badge,
  Banner,
  Button,
  ButtonLink,
  DataTable,
  Input,
  PageHeader,
  Panel,
  Select,
  ShareBars,
  Skeleton,
  Sparkline,
  StatGroup,
  Tabs,
} from '@trustlayer/ui-web';
import { download, toCsv } from '../../../lib/download';
import { ago, dayLabel } from '../../../lib/format';
import { errorMessage, lenderApi } from '../../../lib/lender/api';
import { lq, useAssessments } from '../../../lib/lender/hooks';
import { LenderShell, homeFor } from '../../../lib/lender/Shell';
import { useMe } from '../../../lib/lender/session';
import { assessmentStatus } from '../../../lib/lender/status';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

/** LD4 Dashboard */
function Dashboard() {
  const { staff } = useMe();
  const router = useRouter();
  const d = useQuery({ queryKey: lq.dashboard, queryFn: lenderApi.dashboard });
  const assessments = useAssessments();
  const [range, setRange] = useState<'6' | '12'>('12');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [hello] = useState(greeting);
  const recent = useMemo(
    () =>
      (assessments.data ?? [])
        .filter(
          (a) =>
            (status === 'all' || a.status === status) &&
            (!q ||
              `${a.borrower.ref} ${a.borrower.name} ${a.reference}`
                .toLowerCase()
                .includes(q.toLowerCase())),
        )
        .slice(0, 6),
    [assessments.data, q, status],
  );
  const x = d.data;
  return (
    <>
      <PageHeader
        title={`${hello}, ${staff.name}`}
        subtitle="Assessments run only on borrower-consented data."
        actions={
          <>
            <Button
              variant="outline"
              disabled={!assessments.data}
              onClick={() =>
                download(
                  'assessments.csv',
                  toCsv([
                    ['Reference', 'Borrower ref', 'Purpose', 'Status', 'Requested'],
                    ...(assessments.data ?? []).map((a) => [
                      a.reference,
                      a.borrower.ref,
                      a.purpose,
                      assessmentStatus[a.status].label,
                      a.requestedAt.slice(0, 10),
                    ]),
                  ]),
                  'text/csv',
                )
              }
            >
              Export
            </Button>
            <ButtonLink href="/lender/assessments/new">New assessment</ButtonLink>
          </>
        }
      />
      {d.isError && (
        <Banner tone="danger" title="Some figures did not load">
          {errorMessage(d.error)}
        </Banner>
      )}
      {!x ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <>
          <StatGroup
            stats={[
              {
                label: 'Total assessments',
                value: x.total.toLocaleString('en-NG'),
                trend: `+${x.trend.total}% vs last month`,
                up: true,
                extra: <Sparkline values={x.sparks.total} />,
              },
              {
                label: 'Completed',
                value: x.completed.toLocaleString('en-NG'),
                trend: `+${x.trend.completed}% vs last month`,
                up: true,
                extra: <Sparkline values={x.sparks.completed} />,
              },
              {
                label: 'Awaiting consent',
                value: x.awaitingConsent,
                trend: `${Math.abs(x.trend.awaitingDelta)} fewer than last week`,
                down: false,
                href: '/lender/assessments?tab=awaiting_consent',
                extra: <Sparkline values={x.sparks.awaiting} />,
              },
              {
                label: 'Avg. time to complete',
                value: `${Math.floor(x.avgMinutes / 60)}h ${x.avgMinutes % 60}m`,
                trend: 'Same as last month',
                extra: <Sparkline values={x.sparks.time} filled={false} />,
              },
            ]}
          />
          <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
            <Panel
              title={
                <div>
                  <h2 className="text-base font-semibold">Assessments over time</h2>
                  <p className="text-xs text-text-muted">Completed per month · illustrative data</p>
                </div>
              }
              action={
                <div className="w-40">
                  <Tabs
                    label="Range"
                    value={range}
                    onChange={setRange}
                    tabs={[
                      { value: '6', label: '6M' },
                      { value: '12', label: '12M' },
                    ]}
                  />
                </div>
              }
            >
              <AreaChart
                label="Completed assessments per month"
                unit="completed"
                data={x.monthly
                  .slice(range === '6' ? -6 : 0)
                  .map((m) => ({ x: m.month, y: m.completed }))}
              />
            </Panel>
            <Panel
              title={
                <div>
                  <h2 className="text-base font-semibold">Assessment status</h2>
                  <p className="text-xs text-text-muted">{`${x.total} assessments · all time`}</p>
                </div>
              }
            >
              <ShareBars
                total={x.total}
                items={x.breakdown.map((b) => ({
                  label: assessmentStatus[b.status].label,
                  value: b.count,
                  color: assessmentStatus[b.status].bar,
                }))}
              />
            </Panel>
          </div>
        </>
      )}
      <Panel
        title="Recent assessments"
        flush
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Input
              aria-label="Search borrower"
              placeholder="Search borrower"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-44! py-1.5"
            />
            <Select
              aria-label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-auto! py-1.5"
            >
              <option value="all">All statuses</option>
              {Object.entries(assessmentStatus).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </Select>
            <Link
              href="/lender/assessments"
              className="text-sm font-medium text-brand-accent hover:underline"
            >
              View all
            </Link>
          </div>
        }
      >
        <DataTable<Assessment>
          caption="Recent assessments"
          rows={recent}
          rowKey={(a) => a.id}
          onRowClick={(a) =>
            router.push(
              a.status === 'completed' ? `/lender/reports/${a.id}` : `/lender/assessments/${a.id}`,
            )
          }
          empty={assessments.isPending ? 'Loading…' : 'No assessments match.'}
          columns={[
            {
              key: 'borrower',
              label: 'Borrower',
              render: (a) => (
                <span className="flex items-center gap-3">
                  <Avatar name="B R" size={32} />
                  <span>
                    <span className="block font-medium text-text-primary">{a.borrower.ref}</span>
                    <span className="block text-xs text-text-muted capitalize">
                      {a.borrower.kind}
                    </span>
                  </span>
                </span>
              ),
            },
            { key: 'ref', label: 'Assessment ref', render: (a) => a.reference },
            {
              key: 'status',
              label: 'Status',
              render: (a) => (
                <Badge tone={assessmentStatus[a.status].tone}>
                  {assessmentStatus[a.status].label}
                </Badge>
              ),
            },
            { key: 'requested', label: 'Requested', render: (a) => ago(a.requestedAt) },
            { key: 'purpose', label: 'Purpose', render: (a) => a.purpose },
            { key: 'date', label: 'Date', render: (a) => dayLabel(a.updatedAt) },
          ]}
        />
      </Panel>
    </>
  );
}

export default function LenderHome() {
  const { staff } = useMe();
  const router = useRouter();
  useEffect(() => {
    if (staff.role !== 'administrator') router.replace(homeFor(staff.role));
  }, [staff.role, router]);
  if (staff.role !== 'administrator') return null;
  return (
    <LenderShell area="dashboard" title="Dashboard" breadcrumb={['Dashboard']}>
      <Dashboard />
    </LenderShell>
  );
}
