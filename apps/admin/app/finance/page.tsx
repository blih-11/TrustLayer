'use client';
import { useQuery } from '@tanstack/react-query';
import {
  Banner,
  Button,
  DataTable,
  PageHeader,
  Panel,
  Skeleton,
  StatGroup,
} from '@trustlayer/ui-web';
import { adminApi, errorMessage } from '../../lib/api';
import { download, toCsv } from '../../lib/download';
import { ago, longDate, naira, nairaShort } from '../../lib/format';
import { aq } from '../../lib/hooks';
import { AdminShell } from '../../lib/Shell';

/** AD11 Finance and accounting */
function Finance() {
  const f = useQuery({ queryKey: aq.finance, queryFn: adminApi.finance });
  if (!f.data)
    return f.isError ? (
      <Banner tone="danger">{errorMessage(f.error)}</Banner>
    ) : (
      <Skeleton className="h-96 w-full" />
    );
  const x = f.data;
  const max = Math.max(...x.monthly.flatMap((m) => [m.disbursed, m.collected]));
  return (
    <>
      <PageHeader
        title="Finance and accounting"
        subtitle="Capital, disbursements, collections and the ledger."
        actions={
          <Button
            variant="outline"
            onClick={() =>
              download(
                'ledger.csv',
                toCsv([
                  ['Date', 'Description', 'Account', 'Debit (NGN)', 'Credit (NGN)'],
                  ...x.ledger.map((l) => [
                    l.date.slice(0, 10),
                    l.description,
                    l.account,
                    l.debit,
                    l.credit,
                  ]),
                ]),
                'text/csv',
              )
            }
          >
            Export ledger
          </Button>
        }
      />
      <StatGroup
        stats={[
          { label: 'Capital committed', value: nairaShort(x.capital) },
          { label: 'Disbursed to hospitals', value: nairaShort(x.disbursed) },
          {
            label: 'Collected from patients',
            value: nairaShort(x.collected),
            trend: `${nairaShort(x.fees)} fees`,
          },
          { label: 'Receivable', value: nairaShort(x.receivable) },
        ]}
      />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_360px]">
        <Panel
          title={
            <div>
              <h2 className="text-base font-semibold">Disbursed and collected</h2>
              <p className="text-xs text-text-muted">₦ millions per month · illustrative</p>
            </div>
          }
        >
          <div
            className="flex h-48 items-end gap-4"
            role="img"
            aria-label={x.monthly
              .map(
                (m) =>
                  `${m.month}: disbursed ${m.disbursed.toFixed(1)}M, collected ${m.collected.toFixed(1)}M`,
              )
              .join('; ')}
          >
            {x.monthly.map((m) => (
              <div key={m.month} className="flex flex-1 flex-col items-center gap-2">
                <div className="flex h-40 w-full items-end justify-center gap-1">
                  <span
                    className="w-1/3 rounded-t bg-brand-accent"
                    style={{ height: `${(m.disbursed / max) * 100}%` }}
                  />
                  <span
                    className="w-1/3 rounded-t bg-status-information"
                    style={{ height: `${(m.collected / max) * 100}%` }}
                  />
                </div>
                <span className="text-xs text-text-muted">{m.month}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-4 text-xs text-text-secondary">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-brand-accent" />
              Disbursed
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-status-information" />
              Collected
            </span>
          </div>
        </Panel>
        <Panel title="Bank reconciliation">
          <div className="flex flex-col gap-2 text-sm">
            <div className="flex justify-between">
              <span>Matched</span>
              <span className="font-semibold">{x.reconciliation.matched}</span>
            </div>
            <div className="flex justify-between">
              <span>Unmatched</span>
              <span className="font-semibold text-status-danger">{x.reconciliation.unmatched}</span>
            </div>
            <p className="text-xs text-text-muted">{`Last run ${ago(x.reconciliation.lastRun).toLowerCase()}. Unmatched items are failed settlements under investigation.`}</p>
          </div>
        </Panel>
      </div>
      <Panel title="Ledger" flush>
        <DataTable
          caption="Ledger"
          rows={x.ledger}
          rowKey={(l) => l.id}
          columns={[
            { key: 'd', label: 'Date', render: (l) => longDate(l.date) },
            {
              key: 'desc',
              label: 'Description',
              render: (l) => <span className="text-text-primary">{l.description}</span>,
            },
            { key: 'acc', label: 'Account', render: (l) => l.account },
            { key: 'dr', label: 'Debit', render: (l) => (l.debit ? naira(l.debit) : '—') },
            { key: 'cr', label: 'Credit', render: (l) => (l.credit ? naira(l.credit) : '—') },
          ]}
        />
      </Panel>
    </>
  );
}

export default function FinancePage() {
  return (
    <AdminShell
      area="finance"
      title="Finance and accounting"
      breadcrumb={['Finance and accounting']}
    >
      <Finance />
    </AdminShell>
  );
}
