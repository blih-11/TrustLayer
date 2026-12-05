'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3 } from 'lucide-react';
import {
  Badge,
  Banner,
  Button,
  DataTable,
  EmptyState,
  Modal,
  PageHeader,
  Panel,
  Select,
  Skeleton,
  StatGroup,
} from '@trustlayer/ui-web';
import { download, toCsv } from '../../../../lib/download';
import { dayLabel, naira, nairaShort } from '../../../../lib/format';
import { errorMessage, hospitalApi } from '../../../../lib/hospital/api';
import { hq, useRequests } from '../../../../lib/hospital/hooks';
import { HospitalShell } from '../../../../lib/hospital/Shell';

const ranges = [7, 30, 90, 365];

/** HP12 Reports and reconciliation · HP12-a no data yet */
function Reports() {
  const [days, setDays] = useState(30);
  const [diffs, setDiffs] = useState(false);
  const report = useQuery({ queryKey: hq.reports(days), queryFn: () => hospitalApi.reports(days) });
  const requests = useRequests();
  const [now] = useState(() => Date.now());
  const since = now - days * 86_400_000;
  const inRange = (requests.data ?? []).filter(
    (r) => Date.parse(r.createdAt) > since && r.status !== 'draft',
  );
  const r = report.data;
  const settledValue = r?.settlements.reduce((a, s) => a + s.amount, 0) ?? 0;
  const approved = inRange.filter((x) =>
    [
      'awaiting_agreement',
      'awaiting_deposit',
      'ready_for_settlement',
      'settlement_processing',
      'settled',
      'disputed',
    ].includes(x.status),
  );
  const pendingValue = approved
    .filter((x) => x.status !== 'settled')
    .reduce((a, x) => a + Math.round(x.totalCost * 0.8), 0);
  const empty =
    r && r.settlements.length === 0 && r.adjustments.length === 0 && inRange.length === 0;

  const exportAll = () =>
    download(
      `hospital-report-${days}d.csv`,
      toCsv([
        ['Section', 'Reference', 'Date', 'Transaction ref / type', 'Amount (NGN)', 'Status'],
        ...(r?.settlements ?? []).map((s) => [
          'Settlement',
          s.reference,
          s.date.slice(0, 10),
          s.transactionRef,
          s.amount,
          s.status,
        ]),
        ...(r?.adjustments ?? []).map((a) => [
          'Adjustment',
          a.reference,
          a.date.slice(0, 10),
          a.type,
          a.amount,
          '',
        ]),
        ...(r?.differences ?? []).map((d) => [
          'Difference',
          d.reference,
          '',
          d.transactionRef,
          '',
          d.issue,
        ]),
      ]),
      'text/csv',
    );

  return (
    <>
      <PageHeader
        title="Reports"
        subtitle="Financial reports for your hospital."
        actions={
          <>
            <Select
              aria-label="Date range"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="w-auto!"
            >
              {ranges.map((d) => (
                <option key={d} value={d}>{`Date range: Last ${d} days`}</option>
              ))}
            </Select>
            <Button onClick={exportAll} disabled={!r || !!empty}>
              Export
            </Button>
          </>
        }
      />
      {report.isError && <Banner tone="danger">{errorMessage(report.error)}</Banner>}
      {!r ? (
        <Skeleton className="h-96 w-full" />
      ) : empty ? (
        <Panel>
          <EmptyState
            Icon={BarChart3}
            title="No data for this period yet"
            body="Reports fill in once requests are created and settled. Try a longer date range."
          />
        </Panel>
      ) : (
        <>
          <StatGroup
            stats={[
              { label: 'Total requests', value: inRange.length },
              {
                label: 'Approved financing',
                value: nairaShort(approved.reduce((a, x) => a + Math.round(x.totalCost * 0.8), 0)),
                trend: `${approved.length} requests`,
              },
              {
                label: 'Settled',
                value: nairaShort(settledValue),
                trend: `${r.settlements.length} settlements`,
              },
              {
                label: 'Pending',
                value: nairaShort(pendingValue),
                trend: `${approved.filter((x) => x.status !== 'settled').length} settlements`,
              },
            ]}
          />
          <Panel title="Settlements" flush>
            <DataTable
              caption="Settlements in this period"
              rows={r.settlements}
              rowKey={(s) => s.reference}
              empty="No settlements in this period."
              columns={[
                {
                  key: 'ref',
                  label: 'Reference',
                  render: (s) => (
                    <span className="font-medium text-text-primary">{s.reference}</span>
                  ),
                },
                { key: 'date', label: 'Date', render: (s) => dayLabel(s.date) },
                {
                  key: 'tx',
                  label: 'Transaction ref',
                  render: (s) => <span className="font-mono text-xs">{s.transactionRef}</span>,
                },
                { key: 'amount', label: 'Amount', render: (s) => naira(s.amount) },
                {
                  key: 'status',
                  label: 'Status',
                  render: () => <Badge tone="success">Settled</Badge>,
                },
              ]}
            />
          </Panel>
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Panel title="Refunds and adjustments" flush>
              <DataTable
                caption="Refunds and adjustments"
                rows={r.adjustments}
                rowKey={(a) => a.reference + a.type}
                empty="None in this period."
                columns={[
                  {
                    key: 'ref',
                    label: 'Reference',
                    render: (a) => (
                      <span className="font-medium text-text-primary">{a.reference}</span>
                    ),
                  },
                  {
                    key: 'type',
                    label: 'Type',
                    render: (a) => (a.type === 'refund' ? 'Refund' : 'Adjustment'),
                  },
                  { key: 'amount', label: 'Amount', render: (a) => naira(a.amount) },
                ]}
              />
            </Panel>
            <Panel title="Reconciliation differences">
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-text-secondary">Open differences</span>
                  <span className="text-2xl font-semibold">{r.differences.length}</span>
                </div>
                <p className="text-sm text-text-secondary">
                  {r.differences.length
                    ? `${r.differences.length === 1 ? 'One settlement does' : `${r.differences.length} settlements do`} not match your bank records yet. Review them before month end.`
                    : 'Every settlement matches your bank records.'}
                </p>
                {r.differences.length > 0 && (
                  <Button variant="outline" className="self-start" onClick={() => setDiffs(true)}>
                    Review differences
                  </Button>
                )}
              </div>
            </Panel>
          </div>
        </>
      )}
      <Modal open={diffs} title="Reconciliation differences" onClose={() => setDiffs(false)} wide>
        <ul className="flex flex-col divide-y divide-border-subtle">
          {r?.differences.map((d) => (
            <li key={d.reference} className="flex flex-col gap-1 py-3 text-sm">
              <span className="font-medium">{`${d.reference} · ${d.transactionRef}`}</span>
              <span className="text-text-secondary">{d.issue}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-text-muted">
          Retry a failed settlement or report an issue from the Settlement page.
        </p>
      </Modal>
    </>
  );
}

export default function ReportsPage() {
  return (
    <HospitalShell area="reports" title="Reports" breadcrumb={['Reports']}>
      <Reports />
    </HospitalShell>
  );
}
