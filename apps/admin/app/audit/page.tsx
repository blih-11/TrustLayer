'use client';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { AuditEntry } from '@trustlayer/types';
import {
  Badge,
  Banner,
  Button,
  DataTable,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Tabs,
} from '@trustlayer/ui-web';
import { adminApi, errorMessage } from '../../lib/api';
import { download, toCsv } from '../../lib/download';
import { aq } from '../../lib/hooks';
import { AdminShell } from '../../lib/Shell';

const kinds: Array<{ value: AuditEntry['kind']; label: string }> = [
  { value: 'admin_action', label: 'Admin actions' },
  { value: 'consent', label: 'Consent records' },
  { value: 'access', label: 'Access logs' },
  { value: 'incident', label: 'Incidents' },
];
const result = {
  success: { label: 'Success', tone: 'success' },
  logged: { label: 'Logged', tone: 'neutral' },
  failed: { label: 'Failed', tone: 'danger' },
} as const;

/** AD12 Audit and compliance */
function Audit() {
  const [kind, setKind] = useState<AuditEntry['kind']>('admin_action');
  const [q, setQ] = useState('');
  const [actor, setActor] = useState('all');
  const [days, setDays] = useState(7);
  const [now] = useState(() => Date.now());
  const audit = useQuery({ queryKey: aq.audit(kind), queryFn: () => adminApi.audit(kind) });
  const all = useMemo(() => audit.data ?? [], [audit.data]);
  const actors = [...new Set(all.map((a) => a.actor))].sort();
  const rows = all.filter(
    (a) =>
      (actor === 'all' || a.actor === actor) &&
      (!q || `${a.action} ${a.subject}`.toLowerCase().includes(q.toLowerCase())) &&
      Date.parse(a.at) > now - days * 86_400_000,
  );
  return (
    <>
      <PageHeader
        title="Audit and compliance"
        subtitle="Every staff action, consent record and data access in one trail."
        actions={
          <Button
            variant="outline"
            disabled={!rows.length}
            onClick={async () => {
              await adminApi.audit(kind, true);
              download(
                `audit-${kind}.csv`,
                toCsv([
                  ['Time', 'Actor', 'Action', 'Subject', 'Result'],
                  ...rows.map((a) => [a.at, a.actor, a.action, a.subject, a.result]),
                ]),
                'text/csv',
              );
              audit.refetch();
            }}
          >
            Export
          </Button>
        }
      />
      {audit.isError && <Banner tone="danger">{errorMessage(audit.error)}</Banner>}
      <section className="overflow-hidden rounded-card border border-border-subtle bg-surface-primary">
        <div className="px-4 pt-2">
          <Tabs
            label="Trail"
            value={kind}
            onChange={(k) => (setKind(k), setActor('all'))}
            tabs={kinds}
          />
        </div>
        <div className="flex flex-wrap gap-2 p-4">
          <Input
            aria-label="Search events"
            placeholder="Search events"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="max-w-60"
          />
          <Select
            aria-label="Actor"
            value={actor}
            onChange={(e) => setActor(e.target.value)}
            className="w-auto!"
          >
            <option value="all">Actor: All</option>
            {actors.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </Select>
          <Select
            aria-label="Date"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="w-auto!"
          >
            {[1, 7, 30, 365].map((d) => (
              <option
                key={d}
                value={d}
              >{`Date: Last ${d === 1 ? '24 hours' : `${d} days`}`}</option>
            ))}
          </Select>
        </div>
        {audit.isPending ? (
          <Skeleton className="m-5 h-40" />
        ) : (
          <DataTable
            caption="Audit trail"
            rows={rows}
            rowKey={(a) => a.id}
            empty="No events match."
            columns={[
              {
                key: 't',
                label: 'Time',
                render: (a) =>
                  new Date(a.at).toLocaleString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  }),
              },
              { key: 'actor', label: 'Actor', render: (a) => a.actor },
              {
                key: 'action',
                label: 'Action',
                render: (a) => <span className="text-text-primary">{a.action}</span>,
              },
              { key: 'subject', label: 'Subject', render: (a) => a.subject },
              {
                key: 'result',
                label: 'Result',
                render: (a) => <Badge tone={result[a.result].tone}>{result[a.result].label}</Badge>,
              },
            ]}
          />
        )}
      </section>
      <p className="text-xs text-text-muted">
        Entries cannot be edited or deleted. Exports are themselves logged.
      </p>
    </>
  );
}

export default function AuditPage() {
  return (
    <AdminShell area="audit" title="Audit and compliance" breadcrumb={['Audit and compliance']}>
      <Audit />
    </AdminShell>
  );
}
