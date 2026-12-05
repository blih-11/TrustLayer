'use client';
import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Settlement } from '@trustlayer/types';
import {
  Badge,
  Banner,
  Button,
  ButtonLink,
  DataTable,
  PageHeader,
  Panel,
  Skeleton,
  StatGroup,
  type Column,
} from '@trustlayer/ui-web';
import { download, toCsv } from '../../../../lib/download';
import { longDate, naira, nairaShort } from '../../../../lib/format';
import { errorMessage, hospitalApi } from '../../../../lib/hospital/api';
import { hq, useDashboard, useSettlements } from '../../../../lib/hospital/hooks';
import { HospitalShell } from '../../../../lib/hospital/Shell';
import { useMe } from '../../../../lib/hospital/session';
import { settlementStatus } from '../../../../lib/hospital/status';

function receipt(s: Settlement, hospital: string) {
  return [
    'TRUSTLAYER HEALTHCARE · SETTLEMENT RECEIPT',
    '',
    `Hospital: ${hospital}`,
    `Request: ${s.reference}`,
    `Transaction reference: ${s.transactionRef}`,
    `Amount settled: ${naira(s.approvedAmount)}`,
    `Settled on: ${s.settledAt ? longDate(s.settledAt) : '—'}`,
    '',
    'Sample receipt from the portal prototype.',
  ].join('\n');
}

function SettlementsView() {
  const { hospital } = useMe();
  const qc = useQueryClient();
  const submitted = useSearchParams().get('dispute');
  const d = useDashboard();
  const settlements = useSettlements();
  const disputes = useQuery({ queryKey: hq.disputes, queryFn: hospitalApi.disputes });
  const retry = useMutation({
    mutationFn: hospitalApi.retrySettlement,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: hq.settlements });
      qc.invalidateQueries({ queryKey: hq.requests });
      qc.invalidateQueries({ queryKey: hq.dashboard });
    },
  });
  const list = settlements.data ?? [];
  const failed = list.filter((s) => s.status === 'failed');

  const columns: Column<Settlement>[] = [
    {
      key: 'ref',
      label: 'Reference',
      render: (s) => (
        <Link
          href={`/hospital/requests/${s.requestId}`}
          className="font-medium text-text-primary hover:text-brand-accent"
        >
          {s.reference}
        </Link>
      ),
    },
    { key: 'amount', label: 'Approved amount', render: (s) => naira(s.approvedAmount) },
    {
      key: 'contribution',
      label: 'Patient contribution',
      render: (s) => (s.contribution === 'confirmed' ? 'Confirmed' : 'Pending'),
    },
    {
      key: 'status',
      label: 'Settlement',
      render: (s) => (
        <Badge tone={settlementStatus[s.status].tone}>{settlementStatus[s.status].label}</Badge>
      ),
    },
    {
      key: 'tx',
      label: 'Transaction ref',
      render: (s) => <span className="font-mono text-xs">{s.transactionRef}</span>,
    },
    {
      key: 'receipt',
      label: 'Receipt',
      render: (s) =>
        s.receipt ? (
          <button
            type="button"
            className="font-medium text-brand-accent hover:underline"
            onClick={() => download(`receipt-${s.reference}.txt`, receipt(s, hospital.name))}
          >
            Download
          </button>
        ) : s.status === 'failed' ? (
          <span className="flex gap-3">
            <button
              type="button"
              className="font-medium text-brand-accent hover:underline disabled:opacity-50"
              disabled={retry.isPending}
              onClick={() => retry.mutate(s.id)}
            >
              Retry
            </button>
            <Link
              href={`/hospital/settlements/dispute?settlement=${s.id}`}
              className="font-medium text-brand-accent hover:underline"
            >
              Report
            </Link>
          </span>
        ) : (
          <span className="text-text-muted">Not yet available</span>
        ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Settlements"
        subtitle="Follow TrustLayer settlement of approved financing to your account."
        actions={
          <>
            <Button
              variant="outline"
              disabled={!list.length}
              onClick={() =>
                download(
                  `settlements-${new Date().toISOString().slice(0, 10)}.csv`,
                  toCsv([
                    [
                      'Reference',
                      'Approved amount (NGN)',
                      'Contribution',
                      'Settlement',
                      'Transaction ref',
                      'Settled on',
                    ],
                    ...list.map((s) => [
                      s.reference,
                      s.approvedAmount,
                      s.contribution,
                      s.status,
                      s.transactionRef,
                      s.settledAt?.slice(0, 10) ?? '',
                    ]),
                  ]),
                  'text/csv',
                )
              }
            >
              Export
            </Button>
            <ButtonLink variant="outline" href="/hospital/settlements/dispute">
              Report an issue
            </ButtonLink>
          </>
        }
      />
      {submitted && (
        <Banner
          tone="success"
          title="Dispute submitted"
        >{`Your reference is ${submitted}. Operations will review it and update you here and by email.`}</Banner>
      )}
      {d.data ? (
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
            },
          ]}
        />
      ) : (
        <Skeleton className="h-28 w-full" />
      )}
      {failed.map((s) => (
        <Banner
          key={s.id}
          tone="danger"
          title={`Settlement failed for ${s.reference}`}
          action={
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                loading={retry.isPending && retry.variables === s.id}
                onClick={() => retry.mutate(s.id)}
              >
                Retry settlement
              </Button>
              <ButtonLink
                size="sm"
                variant="outline"
                href={`/hospital/settlements/dispute?settlement=${s.id}`}
              >
                Report an issue
              </ButtonLink>
            </div>
          }
        >
          {`${s.failureReason ?? 'The transfer did not complete.'} Check your settlement account letter, then retry.`}
        </Banner>
      ))}
      {retry.isError && <Banner tone="danger">{errorMessage(retry.error)}</Banner>}
      <Banner tone="info" title="Approved amounts cannot be changed">
        Contact support to request an amendment through the authorised amendment workflow.
      </Banner>
      <Panel
        title="Settlement history"
        flush
        action={
          <button
            type="button"
            className="text-sm font-medium text-brand-accent hover:underline"
            onClick={() =>
              download(
                'settlement-receipts.txt',
                list
                  .filter((s) => s.receipt)
                  .map((s) => receipt(s, hospital.name))
                  .join('\n\n----\n\n'),
              )
            }
          >
            Download all receipts
          </button>
        }
      >
        {settlements.isPending ? (
          <Skeleton className="m-5 h-40" />
        ) : (
          <DataTable
            caption="Settlement history"
            rows={list}
            columns={columns}
            rowKey={(s) => s.id}
            empty="No settlements yet."
          />
        )}
      </Panel>
      {(disputes.data ?? []).length > 0 && (
        <Panel title="Disputes" flush>
          <DataTable
            caption="Settlement disputes"
            rows={disputes.data!}
            rowKey={(x) => x.id}
            columns={[
              {
                key: 'ref',
                label: 'Dispute',
                render: (x) => <span className="font-medium text-text-primary">{x.reference}</span>,
              },
              {
                key: 'st',
                label: 'Settlement',
                render: (x) => list.find((s) => s.id === x.settlementId)?.reference ?? '—',
              },
              { key: 'type', label: 'Issue', render: (x) => x.issueType },
              { key: 'date', label: 'Raised', render: (x) => longDate(x.createdAt) },
              {
                key: 'status',
                label: 'Status',
                render: (x) => (
                  <Badge tone={x.status === 'resolved' ? 'success' : 'info'}>
                    {x.status === 'open'
                      ? 'Open'
                      : x.status === 'reviewing'
                        ? 'Reviewing'
                        : 'Resolved'}
                  </Badge>
                ),
              },
            ]}
          />
        </Panel>
      )}
    </>
  );
}

/** HP10 Settlements · HP10-a settlement failed */
export default function SettlementsPage() {
  return (
    <HospitalShell area="settlements" title="Settlement" breadcrumb={['Settlement']}>
      <Suspense>
        <SettlementsView />
      </Suspense>
    </HospitalShell>
  );
}
