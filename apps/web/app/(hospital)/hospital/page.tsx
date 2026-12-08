'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { ClipboardList } from 'lucide-react';
import type { HospitalRequest, HospitalTransaction } from '@trustlayer/types';
import {
  Badge,
  Banner,
  ButtonLink,
  DataTable,
  EmptyState,
  PageHeader,
  Panel,
  Skeleton,
  StatGroup,
  type Column,
} from '@trustlayer/ui-web';
import { dayLabel, naira, nairaShort } from '../../../lib/format';
import { errorMessage, hospitalApi } from '../../../lib/hospital/api';
import { useDashboard, useRequests, useSettlements } from '../../../lib/hospital/hooks';
import { HospitalShell } from '../../../lib/hospital/Shell';
import { useMe } from '../../../lib/hospital/session';
import {
  needsPatient,
  requestStatus,
  settlementStatus,
  txStatus,
  txType,
} from '../../../lib/hospital/status';

const ref = (r: { reference: string; requestId?: string; id?: string }) => (
  <Link
    href={`/hospital/requests/${r.requestId ?? r.id}`}
    className="font-medium text-text-primary hover:text-brand-accent"
  >
    {r.reference}
  </Link>
);

const txColumns: Column<HospitalTransaction>[] = [
  { key: 'ref', label: 'Reference', render: ref },
  { key: 'type', label: 'Type', render: (t) => txType[t.type] },
  { key: 'date', label: 'Date', render: (t) => dayLabel(t.date) },
  { key: 'amount', label: 'Amount', render: (t) => naira(t.amount) },
  {
    key: 'status',
    label: 'Status',
    render: (t) => <Badge tone={txStatus[t.status].tone}>{txStatus[t.status].label}</Badge>,
  },
];

function Reconciliation({ matched, differences }: { matched: number; differences: number }) {
  const total = Math.max(1, matched + differences);
  return (
    <Panel title="Reconciliation">
      <div className="flex flex-col gap-4">
        {[
          ['Matched', matched, 'bg-status-success'],
          ['Differences', differences, 'bg-status-warning'],
        ].map(([label, n, color]) => (
          <div key={label as string} className="flex flex-col gap-1.5 text-sm">
            <div className="flex justify-between">
              <span>{label}</span>
              <span className="font-semibold">{n}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-background-secondary">
              <div
                className={`h-full ${color}`}
                style={{ width: `${((n as number) / total) * 100}%` }}
              />
            </div>
          </div>
        ))}
        <Link
          href="/hospital/reports"
          className="text-sm font-medium text-brand-accent hover:underline"
        >
          View reconciliation
        </Link>
      </div>
    </Panel>
  );
}

function Loading() {
  return (
    <div className="grid gap-4">
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

/** HP6 Dashboard (administrator) · HP6-a new hospital */
function AdminDashboard() {
  const { hospital } = useMe();
  const d = useDashboard();
  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={`${hospital.name} · ${hospital.branches.map((b) => b.name).join(' and ')}`}
        actions={<ButtonLink href="/hospital/requests/new">New financing request</ButtonLink>}
      />
      {d.isError && (
        <Banner tone="danger" title="Some figures did not load">
          {errorMessage(d.error)}
        </Banner>
      )}
      {!d.data ? (
        !d.isError && <Loading />
      ) : d.data.requests.total === 0 ? (
        <Panel>
          <EmptyState
            Icon={ClipboardList}
            title="No financing requests yet"
            body="Create a request for a patient who needs help paying. They get a secure link to give consent."
          >
            <ButtonLink href="/hospital/requests/new">Create the first request</ButtonLink>
          </EmptyState>
        </Panel>
      ) : (
        <>
          <StatGroup
            stats={[
              {
                label: 'Total financing requests',
                value: d.data.requests.total,
                trend: `+${d.data.requests.thisMonth} this month`,
                up: true,
                href: '/hospital/requests',
              },
              {
                label: 'Pending applications',
                value: d.data.requests.pending,
                trend: `${d.data.requests.needPatientAction} need patient action`,
                href: '/hospital/requests?tab=review',
              },
              {
                label: 'Approved',
                value: d.data.requests.approved,
                trend: `${Math.round((d.data.requests.approved / Math.max(1, d.data.requests.approved + d.data.requests.declined)) * 100)}% of decided`,
              },
              {
                label: 'Declined',
                value: d.data.requests.declined,
                trend: `${Math.round((d.data.requests.declined / Math.max(1, d.data.requests.approved + d.data.requests.declined)) * 100)}% of decided`,
              },
            ]}
          />
          <StatGroup
            size="md"
            stats={[
              {
                label: 'Awaiting patient deposit',
                value: d.data.settlement.awaitingDeposit,
                trend: `Oldest: ${d.data.settlement.oldestDepositDays} days`,
                href: '/hospital/requests?tab=deposit',
              },
              {
                label: 'Awaiting settlement',
                value: d.data.settlement.awaiting,
                trend: 'Expected within 2 days',
                href: '/hospital/settlements',
              },
              {
                label: 'Completed settlements',
                value: d.data.settlement.completed,
                trend: `+${d.data.settlement.completedThisMonth} this month`,
                up: true,
              },
              {
                label: 'Total settlement value',
                value: nairaShort(d.data.settlement.totalValue),
                trend: `+${nairaShort(d.data.settlement.valueThisMonth)} this month`,
                up: true,
              },
            ]}
          />
          <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
            <Panel
              title="Recent transactions"
              action={
                <Link
                  href="/hospital/settlements"
                  className="text-sm font-medium text-brand-accent hover:underline"
                >
                  View settlements
                </Link>
              }
              flush
            >
              <DataTable
                caption="Recent transactions"
                rows={d.data.recent}
                columns={txColumns}
                rowKey={(t) => `${t.type}-${t.reference}`}
              />
            </Panel>
            <div>
              <Reconciliation {...d.data.reconciliation} />
            </div>
          </div>
        </>
      )}
    </>
  );
}

/** HP6-b Home (front desk) */
function FrontDeskHome() {
  const { staff } = useMe();
  const requests = useRequests();
  const router = useRouter();
  const resend = useMutation({ mutationFn: hospitalApi.resendLink });
  const list = requests.data ?? [];
  const waiting = list.filter((r) => needsPatient.includes(r.status));
  const mine = list.filter((r) => r.createdBy === staff.name).slice(0, 5);
  const waitingFor: Record<string, string> = {
    awaiting_patient_consent: 'Patient consent',
    awaiting_agreement: 'Patient agreement',
    awaiting_deposit: 'Patient deposit',
  };
  const cols: Column<HospitalRequest>[] = [
    { key: 'ref', label: 'Reference', render: ref },
    { key: 'patient', label: 'Patient', render: (r) => r.patient.label },
    { key: 'cat', label: 'Category', render: (r) => r.treatmentCategory },
    {
      key: 'status',
      label: 'Status',
      render: (r) => (
        <Badge tone={requestStatus[r.status].tone}>{requestStatus[r.status].label}</Badge>
      ),
    },
    { key: 'updated', label: 'Updated', render: (r) => dayLabel(r.updatedAt) },
  ];
  return (
    <>
      <PageHeader
        title="Home"
        subtitle="Create requests and follow up with patients. You see status only, never financial assessment details."
        actions={<ButtonLink href="/hospital/requests/new">New financing request</ButtonLink>}
      />
      {resend.isSuccess && <Banner tone="success">{resend.data.message}</Banner>}
      {resend.isError && <Banner tone="danger">{errorMessage(resend.error)}</Banner>}
      <Panel title="Needs patient action" flush>
        <DataTable
          caption="Requests waiting for the patient"
          rows={waiting}
          rowKey={(r) => r.id}
          empty="Nothing is waiting for a patient right now."
          columns={[
            { key: 'ref', label: 'Reference', render: ref },
            { key: 'patient', label: 'Patient', render: (r) => r.patient.label },
            { key: 'for', label: 'Waiting for', render: (r) => waitingFor[r.status] },
            { key: 'since', label: 'Since', render: (r) => dayLabel(r.updatedAt) },
            {
              key: 'action',
              label: 'Action',
              render: (r) => (
                <button
                  type="button"
                  disabled={resend.isPending}
                  onClick={() => resend.mutate(r.id)}
                  className="font-medium text-brand-accent hover:underline disabled:opacity-50"
                >
                  Resend link
                </button>
              ),
            },
          ]}
        />
      </Panel>
      <Panel
        title="My recent requests"
        action={
          <Link
            href="/hospital/requests"
            className="text-sm font-medium text-brand-accent hover:underline"
          >
            View all
          </Link>
        }
        flush
      >
        <DataTable
          caption="My recent requests"
          rows={mine}
          columns={cols}
          rowKey={(r) => r.id}
          onRowClick={(r) => router.push(`/hospital/requests/${r.id}`)}
          empty="Requests you create show here."
        />
      </Panel>
    </>
  );
}

/** HP6-c Home (finance officer) */
function FinanceHome() {
  const d = useDashboard();
  const settlements = useSettlements();
  const open = (settlements.data ?? []).filter((s) => s.status !== 'settled');
  return (
    <>
      <PageHeader
        title="Home"
        subtitle="Settlements, reconciliation and reports for your hospital."
        actions={
          <ButtonLink href="/hospital/reports" variant="outline">
            Open reports
          </ButtonLink>
        }
      />
      {!d.data ? (
        <Loading />
      ) : (
        <>
          <StatGroup
            stats={[
              {
                label: 'Approved financing',
                value: nairaShort(d.data.settlement.approvedValue),
                trend: `${d.data.requests.approved} requests`,
              },
              {
                label: 'Contributions confirmed',
                value: nairaShort(d.data.settlement.contributionsValue),
                trend: 'Patient deposits',
              },
              {
                label: 'Settled',
                value: nairaShort(d.data.settlement.totalValue),
                trend: `${d.data.settlement.completed} settlements`,
              },
              {
                label: 'Pending settlement',
                value: nairaShort(d.data.settlement.pendingValue),
                trend: `${d.data.settlement.awaiting} settlements`,
                href: '/hospital/settlements',
              },
            ]}
          />
          {open.some((s) => s.status === 'failed') && (
            <Banner
              tone="danger"
              title="A settlement failed"
              action={
                <ButtonLink href="/hospital/settlements" size="sm" variant="outline">
                  Review
                </ButtonLink>
              }
            >
              The receiving bank rejected a transfer. Check your settlement account and retry or
              report an issue.
            </Banner>
          )}
          <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
            <Panel
              title="Open settlements"
              action={
                <Link
                  href="/hospital/settlements"
                  className="text-sm font-medium text-brand-accent hover:underline"
                >
                  View all
                </Link>
              }
              flush
            >
              <DataTable
                caption="Open settlements"
                rows={open}
                rowKey={(s) => s.id}
                empty="Everything is settled."
                columns={[
                  { key: 'ref', label: 'Reference', render: ref },
                  {
                    key: 'amount',
                    label: 'Approved amount',
                    render: (s) => naira(s.approvedAmount),
                  },
                  { key: 'tx', label: 'Transaction ref', render: (s) => s.transactionRef },
                  {
                    key: 'status',
                    label: 'Settlement',
                    render: (s) => (
                      <Badge tone={settlementStatus[s.status].tone}>
                        {settlementStatus[s.status].label}
                      </Badge>
                    ),
                  },
                ]}
              />
            </Panel>
            <div>
              <Reconciliation {...d.data.reconciliation} />
            </div>
          </div>
        </>
      )}
    </>
  );
}

export default function HospitalHome() {
  const { staff } = useMe();
  const router = useRouter();
  useEffect(() => {
    if (staff.role === 'medical_staff') router.replace('/hospital/requests');
  }, [staff.role, router]);
  return (
    <HospitalShell
      area="dashboard"
      title={staff.role === 'administrator' ? 'Dashboard' : 'Home'}
      breadcrumb={[staff.role === 'administrator' ? 'Dashboard' : 'Home']}
    >
      {staff.role === 'administrator' ? (
        <AdminDashboard />
      ) : staff.role === 'finance_officer' ? (
        <FinanceHome />
      ) : staff.role === 'front_desk' ? (
        <FrontDeskHome />
      ) : null}
    </HospitalShell>
  );
}
