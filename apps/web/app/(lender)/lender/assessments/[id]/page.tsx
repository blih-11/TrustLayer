'use client';
import { Suspense, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, Lock, X } from 'lucide-react';
import type { Assessment } from '@trustlayer/types';
import {
  Badge,
  Banner,
  Button,
  ButtonLink,
  KeyRow,
  Modal,
  Panel,
  Skeleton,
  cn,
} from '@trustlayer/ui-web';
import { longDate } from '../../../../../lib/format';
import { errorMessage, lenderApi } from '../../../../../lib/lender/api';
import { lq, useAssessment } from '../../../../../lib/lender/hooks';
import { LenderShell } from '../../../../../lib/lender/Shell';
import { assessmentStatus } from '../../../../../lib/lender/status';

const time = (iso: string | null) =>
  iso
    ? `${new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
    : 'None';

function Timeline({ items }: { items: Assessment['timeline'] }) {
  return (
    <ol className="flex flex-col">
      {items.map((t, i) => (
        <li key={t.label} className="relative flex gap-4 pb-6 last:pb-0">
          {i < items.length - 1 && (
            <span className="absolute top-7 bottom-0 left-3 w-px bg-border-subtle" aria-hidden />
          )}
          <span
            className={cn(
              'z-10 flex size-6 shrink-0 items-center justify-center rounded-full',
              t.state === 'done' && 'bg-status-success text-white',
              t.state === 'failed' && 'bg-status-danger text-white',
              t.state === 'current' &&
                'border-2 border-brand-accent bg-surface-primary text-brand-accent',
              (t.state === 'none' || t.state === 'waiting') &&
                'bg-background-secondary text-text-muted',
            )}
          >
            {t.state === 'done' ? (
              <Check size={14} strokeWidth={3} />
            ) : t.state === 'failed' ? (
              <X size={14} strokeWidth={3} />
            ) : t.state === 'current' ? (
              <Clock size={12} />
            ) : (
              <Lock size={12} />
            )}
          </span>
          <div>
            <p className="text-sm font-semibold">
              {t.label}{' '}
              <span className="ml-2 text-xs font-normal text-text-muted">
                {t.state === 'current' ? 'Now' : time(t.at)}
              </span>
            </p>
            <p className="text-sm text-text-secondary">{t.detail}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Detail() {
  const { id } = useParams<{ id: string }>();
  const sent = useSearchParams().get('sent');
  const router = useRouter();
  const qc = useQueryClient();
  const a = useAssessment(id);
  const [closeOpen, setCloseOpen] = useState(false);
  const refresh = () => {
    qc.invalidateQueries({ queryKey: lq.assessments });
    qc.invalidateQueries({ queryKey: lq.assessment(id) });
  };
  const resend = useMutation({ mutationFn: () => lenderApi.resendConsent(id) });
  const again = useMutation({
    mutationFn: () => lenderApi.requestAgain(id),
    onSuccess: (n) => (refresh(), router.push(`/lender/assessments/${n.id}?sent=1`)),
  });
  const close = useMutation({
    mutationFn: () => lenderApi.closeAssessment(id),
    onSuccess: () => (refresh(), setCloseOpen(false)),
  });
  if (a.isPending) return <Skeleton className="h-96 w-full" />;
  if (!a.data)
    return (
      <Banner tone="danger" title="Assessment not found">
        {errorMessage(a.error)}
      </Banner>
    );
  const x = a.data;
  const s = assessmentStatus[x.status];
  return (
    <>
      {sent && x.status === 'awaiting_consent' && (
        <Banner
          tone="success"
          title="Consent request sent"
        >{`${x.borrower.name} gets a secure link at ${x.borrower.maskedPhone}. Nothing is accessed until they approve.`}</Banner>
      )}
      {resend.isSuccess && <Banner tone="success">{resend.data.message}</Banner>}
      {(resend.isError || again.isError || close.isError) && (
        <Banner tone="danger">{errorMessage(resend.error ?? again.error ?? close.error)}</Banner>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold tracking-tight">{x.reference}</h1>
            <Badge tone={s.tone}>{s.label}</Badge>
          </div>
          <p className="mt-1 text-sm text-text-secondary">{`${x.borrower.ref} · ${x.purpose} · Requested ${longDate(x.requestedAt)} by ${x.requestedBy.name}`}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {['awaiting_consent', 'declined', 'expired'].includes(x.status) && (
            <Button variant="outline" onClick={() => setCloseOpen(true)}>
              Close request
            </Button>
          )}
          {x.status === 'awaiting_consent' && (
            <Button loading={resend.isPending} onClick={() => resend.mutate()}>
              Resend consent link
            </Button>
          )}
          {['declined', 'expired', 'closed'].includes(x.status) && (
            <Button loading={again.isPending} onClick={() => again.mutate()}>
              Request again
            </Button>
          )}
          {x.status === 'completed' && (
            <ButtonLink href={`/lender/reports/${x.id}`}>View report</ButtonLink>
          )}
        </div>
      </div>
      {x.status === 'declined' && (
        <Banner tone="warning" title="The borrower declined consent">
          No financial data was accessed, retrieved or stored for this request. There is no report
          for this assessment.
        </Banner>
      )}
      {x.status === 'expired' && (
        <Banner tone="neutral" title="This request expired">
          The borrower did not respond within 7 days. No data was accessed.
        </Banner>
      )}
      {x.status === 'awaiting_consent' && (
        <Banner tone="info" title="Waiting for the borrower">
          {`The link expires ${longDate(x.expiresAt)}. You can resend it or close the request.`}
        </Banner>
      )}
      {x.status === 'in_progress' && (
        <Banner tone="info" title="Assessment in progress">
          The borrower gave consent. We are reading the data they chose to share. This usually takes
          under 5 minutes.
        </Banner>
      )}
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_360px]">
        <Panel title="Consent timeline">
          <Timeline items={x.timeline} />
        </Panel>
        <div className="flex flex-col gap-4">
          <Panel title="Request details">
            <dl>
              <KeyRow label="Assessment type">{x.type}</KeyRow>
              <KeyRow label="Purpose">{x.purpose}</KeyRow>
              <KeyRow label="Borrower reference">{x.borrower.ref}</KeyRow>
              <KeyRow label="Consent sent by">
                {x.channel === 'both' ? 'SMS and email' : x.channel === 'sms' ? 'SMS' : 'Email'}
              </KeyRow>
              {x.consent ? (
                <KeyRow label="Consent expires">{longDate(x.consent.expiresAt)}</KeyRow>
              ) : (
                <KeyRow label="Request expires">{longDate(x.expiresAt)}</KeyRow>
              )}
              <KeyRow label="Requested by">{x.requestedBy.name}</KeyRow>
            </dl>
          </Panel>
          {['declined', 'expired'].includes(x.status) && (
            <div className="rounded-card bg-brand-accent-subtle p-5 text-sm">
              <p className="font-semibold text-brand-accent">If you request again</p>
              <p className="text-text-secondary">
                The borrower sees your purpose again and can choose differently. Their earlier
                decision stays on record.
              </p>
            </div>
          )}
        </div>
      </div>
      <Modal
        open={closeOpen}
        title={`Close ${x.reference}?`}
        onClose={() => setCloseOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setCloseOpen(false)}>
              Keep open
            </Button>
            <Button variant="danger" loading={close.isPending} onClick={() => close.mutate()}>
              Close request
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-secondary">
          The consent link stops working. You can request again later.
        </p>
      </Modal>
    </>
  );
}

/** LD7 Consent declined · LD7-a awaiting consent · LD7-b in progress */
export default function AssessmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const a = useAssessment(id);
  return (
    <LenderShell
      area="assessments"
      title="Borrower assessment"
      breadcrumb={['Borrower assessment', a.data?.reference ?? '…']}
    >
      <Suspense>
        <Detail />
      </Suspense>
    </LenderShell>
  );
}
