'use client';
import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ClipboardCheck, X } from 'lucide-react';
import type { Assessment, AssessmentStatus } from '@trustlayer/types';
import {
  Badge,
  Banner,
  Button,
  ButtonLink,
  DataTable,
  EmptyState,
  Input,
  PageHeader,
  Pagination,
  Select,
  Skeleton,
  Tabs,
  sortRows,
  type Column,
} from '@trustlayer/ui-web';
import { download, toCsv } from '../../../../lib/download';
import { ago } from '../../../../lib/format';
import { errorMessage, lenderApi } from '../../../../lib/lender/api';
import { lq, useAssessments } from '../../../../lib/lender/hooks';
import { LenderShell } from '../../../../lib/lender/Shell';
import { useMe } from '../../../../lib/lender/session';
import { actionFor, assessmentStatus } from '../../../../lib/lender/status';

const PAGE = 8;
type Tab = 'all' | AssessmentStatus;
const tabs: Tab[] = ['all', 'awaiting_consent', 'in_progress', 'completed', 'declined', 'expired'];

function List() {
  const { staff } = useMe();
  const analyst = staff.role === 'credit_analyst';
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const assessments = useAssessments();
  const [tab, setTab] = useState<Tab>(
    tabs.includes(params.get('tab') as Tab) ? (params.get('tab') as Tab) : 'all',
  );
  const [q, setQ] = useState(params.get('q') ?? '');
  const [purpose, setPurpose] = useState('all');
  const [days, setDays] = useState(0);
  const [now] = useState(() => Date.now());
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' } | null>({
    key: 'requested',
    dir: 'desc',
  });
  const [page, setPage] = useState(1);
  const [hint, setHint] = useState(true);
  const resend = useMutation({ mutationFn: lenderApi.resendConsent });
  const again = useMutation({
    mutationFn: lenderApi.requestAgain,
    onSuccess: (a) => {
      qc.invalidateQueries({ queryKey: lq.assessments });
      router.push(`/lender/assessments/${a.id}?sent=1`);
    },
  });

  const all = useMemo(() => assessments.data ?? [], [assessments.data]);
  const purposes = [...new Set(all.map((a) => a.purpose))].sort();
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return all.filter(
      (a) =>
        (!t || `${a.reference} ${a.borrower.ref} ${a.borrower.name}`.toLowerCase().includes(t)) &&
        (purpose === 'all' || a.purpose === purpose) &&
        (!days || Date.parse(a.requestedAt) > now - days * 86_400_000),
    );
  }, [all, q, purpose, days, now]);
  const inTab = (t: Tab) => filtered.filter((a) => t === 'all' || a.status === t);
  const columns: Column<Assessment>[] = [
    {
      key: 'ref',
      label: 'Assessment ref',
      sort: (a) => a.reference,
      render: (a) => (
        <Link
          href={
            a.status === 'completed' ? `/lender/reports/${a.id}` : `/lender/assessments/${a.id}`
          }
          className="font-medium text-text-primary hover:text-brand-accent"
        >
          {a.reference}
        </Link>
      ),
    },
    {
      key: 'borrower',
      label: 'Borrower ref',
      sort: (a) => a.borrower.ref,
      render: (a) => a.borrower.ref,
    },
    { key: 'purpose', label: 'Purpose', sort: (a) => a.purpose, render: (a) => a.purpose },
    {
      key: 'status',
      label: 'Status',
      sort: (a) => a.status,
      render: (a) => (
        <Badge tone={assessmentStatus[a.status].tone}>{assessmentStatus[a.status].label}</Badge>
      ),
    },
    {
      key: 'requested',
      label: 'Requested',
      sort: (a) => a.requestedAt,
      render: (a) => ago(a.requestedAt),
    },
    ...(!analyst
      ? [
          {
            key: 'by',
            label: 'Requested by',
            sort: (a: Assessment) => a.requestedBy.name,
            render: (a: Assessment) => a.requestedBy.name,
          },
        ]
      : []),
    {
      key: 'action',
      label: 'Action',
      render: (a) => {
        const act = actionFor(a.status);
        const cls = 'font-medium text-brand-accent hover:underline disabled:opacity-50';
        if (act.act === 'resend')
          return (
            <button
              type="button"
              className={cls}
              disabled={resend.isPending}
              onClick={() => resend.mutate(a.id)}
            >
              {act.label}
            </button>
          );
        if (act.act === 'again')
          return (
            <button
              type="button"
              className={cls}
              disabled={again.isPending}
              onClick={() => again.mutate(a.id)}
            >
              {act.label}
            </button>
          );
        return (
          <Link
            className={cls}
            href={act.to === 'report' ? `/lender/reports/${a.id}` : `/lender/assessments/${a.id}`}
          >
            {act.label}
          </Link>
        );
      },
    },
  ];
  const rows = sortRows(inTab(tab), columns, sort);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const current = Math.min(page, pages);

  return (
    <>
      <PageHeader
        title="Borrower assessment"
        subtitle={
          analyst
            ? 'Your role is Credit analyst. You can create assessments and view reports for your requests.'
            : 'Every assessment you have requested, with its consent and report status.'
        }
        actions={
          <>
            <Button
              variant="outline"
              disabled={!rows.length}
              onClick={() =>
                download(
                  'assessments.csv',
                  toCsv([
                    ['Reference', 'Borrower ref', 'Purpose', 'Status', 'Requested', 'Requested by'],
                    ...rows.map((a) => [
                      a.reference,
                      a.borrower.ref,
                      a.purpose,
                      assessmentStatus[a.status].label,
                      a.requestedAt.slice(0, 10),
                      a.requestedBy.name,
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
      {analyst && hint && (
        <Banner
          tone="info"
          action={
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => setHint(false)}
              className="text-text-muted"
            >
              <X size={16} />
            </button>
          }
        >
          Need access to API, billing or team settings? Ask an institutional administrator to change
          your role.
        </Banner>
      )}
      {resend.isSuccess && <Banner tone="success">{resend.data.message}</Banner>}
      {(resend.isError || again.isError) && (
        <Banner tone="danger">{errorMessage(resend.error ?? again.error)}</Banner>
      )}
      <section className="overflow-hidden rounded-card border border-border-subtle bg-surface-primary">
        <div className="px-4 pt-2">
          <Tabs
            label="Assessment status"
            value={tab}
            onChange={(t) => (setTab(t), setPage(1))}
            tabs={tabs.map((t) => ({
              value: t,
              label: t === 'all' ? 'All' : assessmentStatus[t].label,
              count: inTab(t).length,
            }))}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 p-4">
          <Input
            aria-label="Search borrower or reference"
            placeholder="Search borrower or reference"
            value={q}
            onChange={(e) => (setQ(e.target.value), setPage(1))}
            className="max-w-64"
          />
          <Select
            aria-label="Purpose"
            value={purpose}
            onChange={(e) => (setPurpose(e.target.value), setPage(1))}
            className="w-auto!"
          >
            <option value="all">Purpose: All</option>
            {purposes.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </Select>
          <Select
            aria-label="Date"
            value={days}
            onChange={(e) => (setDays(Number(e.target.value)), setPage(1))}
            className="w-auto!"
          >
            {[
              [0, 'All time'],
              [7, 'Last 7 days'],
              [30, 'Last 30 days'],
            ].map(([v, l]) => (
              <option key={v} value={v}>{`Date: ${l}`}</option>
            ))}
          </Select>
        </div>
        {assessments.isPending ? (
          <div className="flex flex-col gap-2 p-4">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : all.length === 0 ? (
          <EmptyState
            Icon={ClipboardCheck}
            title="No assessments yet"
            body="Send a borrower a consent request to run your first assessment. Nothing is accessed until they approve."
          >
            <ButtonLink href="/lender/assessments/new">New assessment</ButtonLink>
          </EmptyState>
        ) : (
          <>
            <DataTable
              caption="Assessments"
              rows={rows.slice((current - 1) * PAGE, current * PAGE)}
              columns={columns}
              rowKey={(a) => a.id}
              sort={sort}
              onSort={(key) =>
                setSort((s) => ({ key, dir: s?.key === key && s.dir === 'desc' ? 'asc' : 'desc' }))
              }
              empty="No assessments match these filters."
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
    </>
  );
}

/** LD6 Assessments list · LD6-a empty · LD12 Credit analyst view */
export default function AssessmentsPage() {
  return (
    <LenderShell
      area="assessments"
      title="Borrower assessment"
      breadcrumb={['Borrower assessment']}
    >
      <Suspense>
        <List />
      </Suspense>
    </LenderShell>
  );
}
