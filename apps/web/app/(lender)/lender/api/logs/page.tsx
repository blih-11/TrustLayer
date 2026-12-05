'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ApiLog } from '@trustlayer/types';
import {
  Badge,
  Banner,
  DataTable,
  Drawer,
  KeyRow,
  PageHeader,
  Panel,
  Skeleton,
  Tabs,
  type Column,
} from '@trustlayer/ui-web';
import { errorMessage, lenderApi } from '../../../../../lib/lender/api';
import { lq } from '../../../../../lib/lender/hooks';
import { LenderShell } from '../../../../../lib/lender/Shell';

const columns: Column<ApiLog>[] = [
  {
    key: 'time',
    label: 'Time',
    render: (l) =>
      new Date(l.at).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
  },
  {
    key: 'endpoint',
    label: 'Endpoint',
    render: (l) => <span className="font-mono text-xs">{l.endpoint}</span>,
  },
  { key: 'method', label: 'Method', render: (l) => l.method },
  {
    key: 'status',
    label: 'Status',
    render: (l) => (
      <Badge
        tone={l.status < 300 ? 'success' : l.status === 409 ? 'warning' : 'danger'}
      >{`${l.status} ${l.statusText}`}</Badge>
    ),
  },
  { key: 'latency', label: 'Latency', render: (l) => `${l.latencyMs} ms` },
  { key: 'key', label: 'Key', render: (l) => (l.key === 'production' ? 'Production' : 'Sandbox') },
];

/** Request logs */
function Logs() {
  const [filter, setFilter] = useState<'all' | 'errors' | 'success'>('all');
  const [open, setOpen] = useState<ApiLog | null>(null);
  const logs = useQuery({
    queryKey: lq.logs(filter),
    queryFn: () => lenderApi.logs(filter === 'all' ? undefined : filter),
  });
  return (
    <>
      <PageHeader
        title="Request logs"
        subtitle="Every call made with your keys. Logs keep request metadata only, never borrower data."
      />
      {logs.isError && <Banner tone="danger">{errorMessage(logs.error)}</Banner>}
      <Panel
        flush
        title={
          <Tabs
            label="Filter"
            value={filter}
            onChange={setFilter}
            tabs={[
              { value: 'all', label: 'All' },
              { value: 'success', label: 'Successful' },
              { value: 'errors', label: 'Errors' },
            ]}
          />
        }
      >
        {logs.isPending ? (
          <Skeleton className="m-5 h-40" />
        ) : (
          <DataTable
            caption="API request logs"
            rows={logs.data ?? []}
            rowKey={(l) => l.id}
            columns={columns}
            onRowClick={setOpen}
            empty="No requests match."
          />
        )}
      </Panel>
      <Drawer
        open={!!open}
        onClose={() => setOpen(null)}
        title={<p className="font-mono text-sm">{open ? `${open.method} ${open.endpoint}` : ''}</p>}
      >
        {open && (
          <dl className="p-5">
            <KeyRow label="Request ID">
              <span className="font-mono text-xs">{open.requestId}</span>
            </KeyRow>
            <KeyRow label="Status">{`${open.status} ${open.statusText}`}</KeyRow>
            <KeyRow label="Latency">{`${open.latencyMs} ms`}</KeyRow>
            <KeyRow label="Key">{open.key}</KeyRow>
            <KeyRow label="Time">{new Date(open.at).toLocaleString('en-GB')}</KeyRow>
            {open.status === 409 && (
              <p className="pt-4 text-sm text-text-secondary">
                409 No consent: the borrower has not granted consent, or withdrew it. Ask them to
                approve the consent request.
              </p>
            )}
            {open.status === 422 && (
              <p className="pt-4 text-sm text-text-secondary">
                422 Invalid: the request body failed validation. Check required fields against the
                API documentation.
              </p>
            )}
          </dl>
        )}
      </Drawer>
    </>
  );
}

export default function LogsPage() {
  return (
    <LenderShell area="api" title="Request logs" breadcrumb={['Integration', 'Request logs']}>
      <Logs />
    </LenderShell>
  );
}
