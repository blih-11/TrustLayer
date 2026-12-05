'use client';
import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ClipboardList } from 'lucide-react';
import type { HospitalRequest } from '@trustlayer/types';
import {
  Badge,
  Banner,
  Button,
  ButtonLink,
  DataTable,
  Drawer,
  EmptyState,
  Input,
  KeyRow,
  PageHeader,
  Pagination,
  Select,
  Skeleton,
  Stepper,
  Tabs,
  sortRows,
  type Column,
} from '@trustlayer/ui-web';
import { dayLabel, naira } from '../../../../lib/format';
import { errorMessage } from '../../../../lib/hospital/api';
import { useCan, useRequests } from '../../../../lib/hospital/hooks';
import { HospitalShell } from '../../../../lib/hospital/Shell';
import { useMe } from '../../../../lib/hospital/session';
import {
  requestStatus,
  requestTabLabel,
  requestTabs,
  type RequestTab,
} from '../../../../lib/hospital/status';

const PAGE = 8;
const ranges = { 7: 'Last 7 days', 30: 'Last 30 days', 90: 'Last 90 days', 0: 'All time' } as const;

/** Builds and downloads a CSV of the rows in view. */
function exportCsv(rows: HospitalRequest[], branchName: (id: string) => string) {
  const head = [
    'Reference',
    'Patient',
    'Treatment category',
    'Branch',
    'Total cost (NGN)',
    'Status',
    'Updated',
  ];
  const body = rows.map((r) => [
    r.reference,
    r.patient.label,
    r.treatmentCategory,
    branchName(r.branchId),
    r.totalCost,
    requestStatus[r.status].label,
    r.updatedAt.slice(0, 10),
  ]);
  const csv = [head, ...body]
    .map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `financing-requests-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** HP7-a Request quick view */
function QuickView({
  r,
  onClose,
  branch,
}: {
  r: HospitalRequest | null;
  onClose: () => void;
  branch: (id: string) => string;
}) {
  return (
    <Drawer
      open={!!r}
      onClose={onClose}
      width="w-[460px]"
      title={
        r && (
          <div className="flex flex-col gap-1">
            <p className="font-semibold">{r.reference}</p>
            <Badge tone={requestStatus[r.status].tone} className="self-start">
              {requestStatus[r.status].label}
            </Badge>
          </div>
        )
      }
    >
      {r && (
        <div className="flex flex-col gap-5 p-5">
          <Stepper steps={r.steps} />
          {r.statusNote && <Banner tone={requestStatus[r.status].tone}>{r.statusNote}</Banner>}
          <dl>
            <KeyRow label="Patient">{r.patient.label}</KeyRow>
            <KeyRow label="Treatment category">{r.treatmentCategory}</KeyRow>
            <KeyRow label="Total cost">{naira(r.totalCost)}</KeyRow>
            <KeyRow label="Branch">{branch(r.branchId)}</KeyRow>
            <KeyRow label="Updated">{dayLabel(r.updatedAt)}</KeyRow>
          </dl>
          <ButtonLink href={`/hospital/requests/${r.id}`}>Open request</ButtonLink>
        </div>
      )}
    </Drawer>
  );
}

function RequestsView() {
  const { hospital } = useMe();
  const canCreate = useCan('createRequest');
  const params = useSearchParams();
  const requests = useRequests();
  const [tab, setTab] = useState<RequestTab>(
    (params.get('tab') as RequestTab) in requestTabs ? (params.get('tab') as RequestTab) : 'all',
  );
  const [q, setQ] = useState(params.get('q') ?? '');
  const [branchId, setBranchId] = useState('all');
  const [category, setCategory] = useState('all');
  const [days, setDays] = useState<keyof typeof ranges>(0);
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' } | null>({
    key: 'updated',
    dir: 'desc',
  });
  const [page, setPage] = useState(1);
  const [quick, setQuick] = useState<HospitalRequest | null>(null);
  const branch = (id: string) => hospital.branches.find((b) => b.id === id)?.name ?? '—';

  const [now] = useState(() => Date.now());
  const all = useMemo(() => requests.data ?? [], [requests.data]);
  const categories = [...new Set(all.map((r) => r.treatmentCategory))].sort();
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return all.filter(
      (r) =>
        (!term ||
          r.reference.toLowerCase().includes(term) ||
          r.patient.label.toLowerCase().includes(term)) &&
        (branchId === 'all' || r.branchId === branchId) &&
        (category === 'all' || r.treatmentCategory === category) &&
        (!days || Date.parse(r.updatedAt) > now - days * 86_400_000),
    );
  }, [all, q, branchId, category, days, now]);
  const inTab = (t: RequestTab) =>
    filtered.filter((r) => !requestTabs[t] || (requestTabs[t] as string[]).includes(r.status));
  const columns: Column<HospitalRequest>[] = [
    {
      key: 'ref',
      label: 'Reference',
      sort: (r) => r.reference,
      render: (r) => (
        <Link
          href={`/hospital/requests/${r.id}`}
          onClick={(e) => e.stopPropagation()}
          className="font-medium text-text-primary hover:text-brand-accent"
        >
          {r.reference}
        </Link>
      ),
    },
    {
      key: 'patient',
      label: 'Patient',
      sort: (r) => r.patient.label,
      render: (r) => r.patient.label,
    },
    {
      key: 'cat',
      label: 'Treatment category',
      sort: (r) => r.treatmentCategory,
      render: (r) => r.treatmentCategory,
    },
    {
      key: 'cost',
      label: 'Total cost',
      sort: (r) => r.totalCost,
      render: (r) => naira(r.totalCost),
    },
    {
      key: 'status',
      label: 'Status',
      sort: (r) => requestStatus[r.status].label,
      render: (r) => (
        <Badge tone={requestStatus[r.status].tone}>{requestStatus[r.status].label}</Badge>
      ),
    },
    {
      key: 'updated',
      label: 'Updated',
      sort: (r) => r.updatedAt,
      render: (r) => dayLabel(r.updatedAt),
    },
  ];
  const rows = sortRows(inTab(tab), columns, sort);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const current = Math.min(page, pages);
  const shown = rows.slice((current - 1) * PAGE, current * PAGE);
  const reset = () => setPage(1);

  return (
    <>
      <PageHeader
        title="Financing requests"
        subtitle="Track every patient financing request. Status only, no financial assessment details."
        actions={
          <>
            <Button
              variant="outline"
              disabled={!rows.length}
              onClick={() => exportCsv(rows, branch)}
            >
              Export
            </Button>
            {canCreate && (
              <ButtonLink href="/hospital/requests/new">New financing request</ButtonLink>
            )}
          </>
        }
      />
      {requests.isError && <Banner tone="danger">{errorMessage(requests.error)}</Banner>}
      <section className="overflow-hidden rounded-card border border-border-subtle bg-surface-primary">
        <div className="px-4 pt-2">
          <Tabs
            label="Request status"
            value={tab}
            onChange={(t) => (setTab(t), reset())}
            tabs={(Object.keys(requestTabs) as RequestTab[]).map((t) => ({
              value: t,
              label: requestTabLabel[t],
              count: inTab(t).length,
            }))}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 p-4">
          <Input
            aria-label="Search reference or patient"
            placeholder="Search reference or patient"
            value={q}
            onChange={(e) => (setQ(e.target.value), reset())}
            className="max-w-60"
          />
          <Select
            aria-label="Branch"
            value={branchId}
            onChange={(e) => (setBranchId(e.target.value), reset())}
            className="w-auto!"
          >
            <option value="all">Branch: All</option>
            {hospital.branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Category"
            value={category}
            onChange={(e) => (setCategory(e.target.value), reset())}
            className="w-auto!"
          >
            <option value="all">Category: All</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <Select
            aria-label="Date"
            value={days}
            onChange={(e) => (setDays(Number(e.target.value) as keyof typeof ranges), reset())}
            className="w-auto!"
          >
            {Object.entries(ranges).map(([v, l]) => (
              <option key={v} value={v}>{`Date: ${l}`}</option>
            ))}
          </Select>
          {Boolean(q || branchId !== 'all' || category !== 'all' || days) && (
            <Button
              variant="link"
              size="sm"
              onClick={() => (
                setQ(''),
                setBranchId('all'),
                setCategory('all'),
                setDays(0),
                reset()
              )}
            >
              Clear filters
            </Button>
          )}
        </div>
        {requests.isPending ? (
          <div className="flex flex-col gap-2 p-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : all.length === 0 ? (
          <EmptyState
            Icon={ClipboardList}
            title="No financing requests yet"
            body="Requests you create show here with their status."
          >
            {canCreate && (
              <ButtonLink href="/hospital/requests/new">New financing request</ButtonLink>
            )}
          </EmptyState>
        ) : (
          <>
            <DataTable
              caption="Financing requests"
              rows={shown}
              columns={columns}
              rowKey={(r) => r.id}
              onRowClick={setQuick}
              sort={sort}
              onSort={(key) =>
                setSort((s) => ({ key, dir: s?.key === key && s.dir === 'desc' ? 'asc' : 'desc' }))
              }
              empty="No requests match these filters."
            />
            {rows.length > 0 && (
              <Pagination
                page={current}
                pages={pages}
                onPage={setPage}
                total={rows.length}
                shown={`${(current - 1) * PAGE + 1}–${Math.min(current * PAGE, rows.length)}`}
              />
            )}
          </>
        )}
      </section>
      <QuickView r={quick} onClose={() => setQuick(null)} branch={branch} />
    </>
  );
}

/** HP7 Financing requests · HP7-a empty · HP7 quick view */
export default function RequestsPage() {
  return (
    <HospitalShell area="requests" title="Financing requests" breadcrumb={['Financing requests']}>
      <Suspense>
        <RequestsView />
      </Suspense>
    </HospitalShell>
  );
}
