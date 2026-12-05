'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, Gem } from 'lucide-react';
import type { AssessmentReport } from '@trustlayer/types';
import {
  Badge,
  Banner,
  Button,
  Field,
  Modal,
  Panel,
  Segments,
  Skeleton,
  Textarea,
  cn,
} from '@trustlayer/ui-web';
import { longDate, naira } from '../../../../../lib/format';
import { errorMessage, lenderApi } from '../../../../../lib/lender/api';
import { lq, useAssessment } from '../../../../../lib/lender/hooks';
import { LenderShell } from '../../../../../lib/lender/Shell';

const basisLabel = {
  verified_fact: 'Verified fact',
  ai_inference: 'AI inference',
  entered_by_you: 'Entered by you',
} as const;
const confidenceSegments = { low: 1, medium: 2, high: 3 } as const;

function Basis({ b }: { b: keyof typeof basisLabel }) {
  return (
    <Badge tone={b === 'verified_fact' ? 'success' : b === 'ai_inference' ? 'info' : 'neutral'}>
      {basisLabel[b]}
    </Badge>
  );
}

function Meta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[11px] font-semibold tracking-wider text-text-muted uppercase">{label}</p>
      <div className="text-sm text-text-primary">{children}</div>
    </div>
  );
}

function Indicators({ r }: { r: AssessmentReport }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <div>
        <p className="mb-2 text-[11px] font-semibold tracking-wider text-text-muted uppercase">
          Positive indicators
        </p>
        <ul className="flex flex-col gap-2 text-sm">
          {r.positive.map((p) => (
            <li key={p} className="flex gap-2">
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-status-success" aria-hidden />
              {p}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-4">
        <div>
          <p className="mb-2 text-[11px] font-semibold tracking-wider text-text-muted uppercase">
            Risk indicators
          </p>
          <ul className="flex flex-col gap-2 text-sm">
            {r.risks.map((x) => (
              <li key={x.text} className="flex gap-2">
                {x.severity === 'high' ? (
                  <span className="mt-1.5 size-2 shrink-0 rotate-45 bg-status-danger" aria-hidden />
                ) : (
                  <span
                    className="mt-1.5 size-0 shrink-0 border-x-4 border-b-[7px] border-x-transparent border-b-status-warning"
                    aria-hidden
                  />
                )}
                <span>
                  {x.text}
                  <span className="sr-only">{` (${x.severity} risk)`}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-2 text-[11px] font-semibold tracking-wider text-text-muted uppercase">
            Missing information
          </p>
          <ul className="flex flex-col gap-2 text-sm text-text-secondary">
            {r.missing.map((m) => (
              <li key={m} className="flex gap-2">
                <span className="mt-2.5 h-0.5 w-2 shrink-0 bg-text-muted" aria-hidden />
                {m}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function Report() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const a = useAssessment(id);
  const report = useQuery({
    queryKey: lq.report(id),
    queryFn: () => lenderApi.report(id),
    retry: false,
  });
  const [requestKind, setRequestKind] = useState<'correction' | 'human_review' | null>(null);
  const [note, setNote] = useState('');
  const [stopOpen, setStopOpen] = useState(false);
  const [shared, setShared] = useState(false);
  const [openEvidence, setOpenEvidence] = useState<string[]>([]);
  const ask = useMutation({
    mutationFn: () => lenderApi.reportRequest(id, requestKind!, note.trim()),
    onSuccess: (r) => {
      qc.setQueryData(lq.report(id), r);
      setRequestKind(null);
      setNote('');
    },
  });
  const stop = useMutation({
    mutationFn: () => lenderApi.stopUsingData(id),
    onSuccess: () => {
      setStopOpen(false);
      qc.invalidateQueries({ queryKey: lq.assessment(id) });
      qc.invalidateQueries({ queryKey: lq.report(id) });
    },
  });
  if (report.isPending || a.isPending) return <Skeleton className="h-[600px] w-full" />;
  if (!report.data)
    return (
      <Banner
        tone="warning"
        title="This report isn't available"
        action={
          <Link
            href={`/lender/assessments/${id}`}
            className="text-sm font-medium text-brand-accent hover:underline"
          >
            Open assessment
          </Link>
        }
      >
        {errorMessage(report.error)}
      </Banner>
    );
  const r = report.data;
  const consent = a.data?.consent;
  const connected = r.completeness.filter((c) => c.connected).length;
  const open = (k: 'correction' | 'human_review') =>
    r.requests.find((x) => x.kind === k && x.status === 'open');
  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      /* clipboard blocked: the banner still shows the link */
    }
    setShared(true);
  };

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4 print:hidden">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold tracking-tight">Assessment report</h1>
            <Badge tone="success">Completed</Badge>
          </div>
          <p className="mt-1 text-sm text-text-secondary">
            For your review. The lending decision remains with your institution.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => window.print()}>
            Download PDF
          </Button>
          <Button onClick={share}>Share with team</Button>
        </div>
      </div>
      {shared && (
        <Banner
          tone="success"
          title="Link copied"
        >{`Anyone in your institution with report access can open ${r.reference}. Every view is logged.`}</Banner>
      )}
      {ask.isSuccess && (
        <Banner tone="success">
          Request sent. TrustLayer reviewers reply within 1 business day and the report shows the
          outcome.
        </Banner>
      )}
      <section className="grid grid-cols-2 gap-5 rounded-card border border-border-subtle bg-surface-primary p-5 md:grid-cols-3 xl:grid-cols-6">
        <Meta label="Assessment reference">{r.reference}</Meta>
        <Meta label="Borrower reference">{r.borrowerRef}</Meta>
        <Meta label="Report date">{longDate(r.reportDate)}</Meta>
        <Meta label="Purpose">{r.purpose}</Meta>
        <Meta label="Data sources">{r.dataSources.join(', ')}</Meta>
        <Meta label="Data freshness">
          <span className="flex items-center gap-1.5 text-status-success">
            <span className="size-2 rounded-full bg-status-success" aria-hidden />
            {r.freshness}
          </span>
        </Meta>
      </section>
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_360px]">
        <Panel
          title="Financial trust assessment"
          action={<span className="text-xs text-text-muted">Illustrative sample</span>}
        >
          <div className="flex flex-col gap-6">
            <div className="rounded-xl border border-status-information/40 bg-status-information-bg p-4">
              <p className="text-[11px] font-semibold tracking-wider text-text-muted uppercase">
                Assessment outcome
              </p>
              <p className="mt-1 text-lg font-semibold">{r.outcome.headline}</p>
              <p className="mt-1 text-sm text-text-secondary">{r.outcome.summary}</p>
              <div className="mt-3 flex items-center gap-2 text-sm text-text-secondary">
                <Badge tone="info">AI inference</Badge>
                <span>
                  —{' '}
                  {r.outcome.review === 'awaiting_human_review'
                    ? 'Awaiting human review'
                    : 'Reviewed by a person'}
                </span>
              </div>
            </div>
            <Indicators r={r} />
            <div className="flex flex-col gap-2 border-t border-border-subtle pt-5">
              <div className="flex items-center justify-between text-sm">
                <span>Assessment confidence</span>
                <span className="font-semibold text-status-information capitalize">
                  {r.confidence}
                </span>
              </div>
              <Segments
                filled={confidenceSegments[r.confidence]}
                of={3}
                color="bg-status-information"
              />
              <p className="text-xs text-text-muted">
                Reflects data quality and coverage. It is not the probability that a borrower will
                repay.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <Meta label="Assessed">{longDate(r.assessedAt)}</Meta>
              <Meta label="Model version">
                <span className="font-mono">{r.modelVersion}</span>
              </Meta>
              <Meta label="Evidence sources">{`${connected} connected`}</Meta>
              <Meta label="Data freshness">{r.freshness}</Meta>
            </div>
            <div className="flex flex-wrap gap-2 print:hidden">
              <Button
                variant="outline"
                disabled={!!open('correction')}
                onClick={() => (ask.reset(), setRequestKind('correction'))}
              >
                {open('correction') ? 'Correction requested' : 'Request correction'}
              </Button>
              <Button
                variant="outline"
                disabled={!!open('human_review')}
                onClick={() => (ask.reset(), setRequestKind('human_review'))}
              >
                {open('human_review') ? 'Human review requested' : 'Request human review'}
              </Button>
            </div>
          </div>
        </Panel>
        <div className="flex flex-col gap-4">
          {consent && !consent.revokedAt && (
            <div className="flex items-start gap-3 rounded-card border border-status-success/40 bg-status-success-bg p-4 text-sm">
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-status-success" aria-hidden />
              <div className="flex-1">
                <p className="font-semibold">Consent granted</p>
                <p className="text-xs text-text-secondary">{`Purpose: ${r.purpose.toLowerCase()} · expires ${longDate(consent.expiresAt)}`}</p>
              </div>
              <button
                type="button"
                className="text-sm font-medium text-brand-accent hover:underline print:hidden"
                onClick={() => setStopOpen(true)}
              >
                Stop using data
              </button>
            </div>
          )}
          <Panel
            title="Data completeness"
            action={
              <span className="font-mono text-xs text-text-muted">{`${connected} of ${r.completeness.length} sources`}</span>
            }
          >
            <div className="flex flex-col gap-3">
              <Segments filled={connected} of={r.completeness.length} />
              <ul className="flex flex-col gap-2 text-sm">
                {r.completeness.map((c) => (
                  <li key={c.source} className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      {c.connected ? (
                        <span className="size-2 rounded-full bg-status-success" aria-hidden />
                      ) : (
                        <span className="h-0.5 w-2 bg-text-muted" aria-hidden />
                      )}
                      {c.source}
                    </span>
                    <span className={c.connected ? 'text-status-success' : 'text-text-muted'}>
                      {c.connected ? 'Connected' : 'Not connected'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </Panel>
        </div>
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_360px]">
        <Panel title="Affordability">
          <div className="flex flex-col gap-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-background-secondary p-4">
                <p className="text-xs text-text-secondary">Disposable income</p>
                <p className="text-2xl font-semibold">{naira(r.affordability.disposableIncome)}</p>
                <p className="text-xs text-text-muted">per month · AI inference</p>
              </div>
              <div className="rounded-xl bg-background-secondary p-4">
                <p className="text-xs text-text-secondary">Proposed repayment</p>
                <p className="text-2xl font-semibold">{naira(r.affordability.proposedRepayment)}</p>
                <p className="text-xs text-text-muted">per month · entered by you</p>
              </div>
            </div>
            {[
              [
                'Income stability',
                r.affordability.incomeStability,
                r.affordability.stabilityNote,
                'bg-status-success',
              ],
              [
                'Obligation load',
                r.affordability.obligationLoad,
                'Share of average income used by obligations',
                'bg-status-warning',
              ],
            ].map(([label, v, note, color]) => (
              <div key={label as string} className="flex flex-col gap-1.5 text-sm">
                <div className="flex justify-between font-medium">
                  <span>{label}</span>
                  <span>{`${v}%`}</span>
                </div>
                <div
                  className="h-1.5 overflow-hidden rounded-full bg-background-secondary"
                  role="meter"
                  aria-valuenow={v as number}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={label as string}
                >
                  <div className={cn('h-full', color as string)} style={{ width: `${v}%` }} />
                </div>
                <p className="text-xs text-text-muted">{note}</p>
              </div>
            ))}
            <p className="text-xs text-text-muted">
              Affordability describes this borrower for this request. It is not a credit decision.
            </p>
          </div>
        </Panel>
        <Panel title="Existing obligations" flush>
          <ul className="flex flex-col">
            {r.obligations.map((o) => (
              <li
                key={o.label}
                className="flex items-center justify-between gap-3 border-t border-border-subtle px-5 py-3.5 text-sm"
              >
                <span>{o.label}</span>
                <span className="flex items-center gap-3">
                  <Basis b={o.basis} />
                  <span className="font-medium">{naira(o.amount)}</span>
                </span>
              </li>
            ))}
            <li className="flex items-center justify-between border-t border-border-subtle px-5 py-3.5 text-sm font-semibold">
              <span>Total per month</span>
              <span>{naira(r.obligations.reduce((s, o) => s + o.amount, 0))}</span>
            </li>
          </ul>
        </Panel>
      </div>
      <Panel
        title={
          <div>
            <h2 className="text-base font-semibold">Supporting evidence</h2>
            <p className="text-sm text-text-secondary">
              Open a section to see the data behind this assessment.
            </p>
          </div>
        }
        flush
      >
        <ul>
          {r.evidence.map((e) => {
            const isOpen = openEvidence.includes(e.title);
            return (
              <li key={e.title} className="border-t border-border-subtle">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setOpenEvidence((o) =>
                      isOpen ? o.filter((x) => x !== e.title) : [...o, e.title],
                    )
                  }
                  className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-background-primary"
                >
                  <span className="flex-1">
                    <span className="block text-sm font-semibold">{e.title}</span>
                    <span className="block text-sm text-text-secondary">{e.summary}</span>
                  </span>
                  {e.basis && <Basis b={e.basis} />}
                  <ChevronDown
                    size={18}
                    className={cn('text-text-muted transition', isOpen && 'rotate-180')}
                  />
                </button>
                {isOpen && (
                  <ul className="flex list-disc flex-col gap-1.5 px-10 pb-5 text-sm text-text-secondary">
                    {e.details.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </Panel>
      {r.requests.length > 0 && (
        <Panel title="Your requests">
          <ul className="flex flex-col gap-3 text-sm">
            {r.requests.map((x) => (
              <li key={x.at} className="flex items-start justify-between gap-4">
                <span>
                  <span className="font-medium">
                    {x.kind === 'correction' ? 'Correction' : 'Human review'}
                  </span>
                  <span className="block text-text-secondary">{x.note}</span>
                </span>
                <Badge tone={x.status === 'open' ? 'info' : 'success'}>
                  {x.status === 'open' ? 'Open' : 'Done'}
                </Badge>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <p className="flex items-center gap-2 text-xs text-text-muted">
        <Gem size={12} />{' '}
        {`AI-generated · Model ${r.modelVersion} · Illustrative sample data · TrustLayer does not make lending decisions.`}
      </p>
      <Modal
        open={!!requestKind}
        title={requestKind === 'correction' ? 'Request a correction' : 'Request human review'}
        onClose={() => setRequestKind(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setRequestKind(null)}>
              Cancel
            </Button>
            <Button
              disabled={note.trim().length < 10}
              loading={ask.isPending}
              onClick={() => ask.mutate()}
            >
              Send request
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-secondary">
          {requestKind === 'correction'
            ? 'Tell us which fact looks wrong and why. A reviewer checks it against the consented data.'
            : 'A trained reviewer reads the evidence and confirms or changes the outcome.'}
        </p>
        {ask.isError && <Banner tone="danger">{errorMessage(ask.error)}</Banner>}
        <Field
          label="What should we check?"
          htmlFor="note"
          hint="At least 10 characters. Do not include data the borrower didn’t share."
        >
          <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </Modal>
      <Modal
        open={stopOpen}
        title="Stop using this borrower’s data?"
        onClose={() => setStopOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setStopOpen(false)}>
              Keep using
            </Button>
            <Button variant="danger" loading={stop.isPending} onClick={() => stop.mutate()}>
              Stop using data
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-secondary">
          The report stops being available to your institution and TrustLayer stops refreshing the
          data. The borrower is told. You can&apos;t undo this; a new consent request would be
          needed.
        </p>
        {stop.isError && <Banner tone="danger">{errorMessage(stop.error)}</Banner>}
      </Modal>
    </>
  );
}

/** LD8 Assessment report · LD8-open supporting details · LD8-ask */
export default function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const a = useAssessment(id);
  return (
    <LenderShell
      area="reports"
      title="Assessment reports"
      breadcrumb={['Assessment reports', a.data?.reference ?? '…']}
      reference={a.data?.reference}
    >
      <Report />
    </LenderShell>
  );
}
