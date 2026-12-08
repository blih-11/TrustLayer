'use client';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, X } from 'lucide-react';
import {
  Badge,
  Banner,
  Button,
  Field,
  KeyRow,
  Modal,
  PageHeader,
  Panel,
  Skeleton,
  Textarea,
} from '@trustlayer/ui-web';
import { adminApi, errorMessage } from '../../../lib/api';
import { ago, naira } from '../../../lib/format';
import { aq } from '../../../lib/hooks';
import { AdminShell } from '../../../lib/Shell';
import { useMe } from '../../../lib/session';
import { applicationStatus, recommendation } from '../../../lib/status';

type Decision = 'approve' | 'decline' | 'escalate' | 'request_information';
const copy: Record<
  Decision,
  {
    title: string;
    label: string;
    body: string;
    field: string;
    variant: 'primary' | 'danger' | 'outline';
  }
> = {
  approve: {
    title: 'Approve this application?',
    label: 'Approve',
    body: 'The patient gets their offer. You are the decision maker of record.',
    field: 'Note (optional)',
    variant: 'primary',
  },
  decline: {
    title: 'Decline this application?',
    label: 'Decline',
    body: 'The patient and hospital are told it was not approved. The reason stays internal.',
    field: 'Reason',
    variant: 'danger',
  },
  escalate: {
    title: 'Escalate to risk and finance?',
    label: 'Escalate',
    body: 'A senior reviewer takes the decision. It leaves your queue.',
    field: 'Why escalate?',
    variant: 'outline',
  },
  request_information: {
    title: 'Request information',
    label: 'Send request',
    body: 'The hospital sees this message on the request and can upload documents.',
    field: 'What do you need?',
    variant: 'outline',
  },
};

/** AD7 Application review */
function Application() {
  const { id } = useParams<{ id: string }>();
  const { staff } = useMe();
  const qc = useQueryClient();
  const a = useQuery({ queryKey: aq.application(id), queryFn: () => adminApi.application(id) });
  const [decision, setDecision] = useState<Decision | null>(null);
  const [note, setNote] = useState('');
  const done = (x: Awaited<ReturnType<typeof adminApi.application>>) => {
    qc.setQueryData(aq.application(id), x);
    qc.invalidateQueries({ queryKey: aq.applications });
    qc.invalidateQueries({ queryKey: aq.overview });
  };
  const decide = useMutation({
    mutationFn: () => adminApi.decideApplication(id, decision!, note.trim() || undefined),
    onSuccess: (x) => (done(x), setDecision(null), setNote('')),
  });
  const assign = useMutation({ mutationFn: () => adminApi.assignApplication(id), onSuccess: done });
  if (!a.data)
    return a.isError ? (
      <Banner tone="danger">{errorMessage(a.error)}</Banner>
    ) : (
      <Skeleton className="h-96 w-full" />
    );
  const x = a.data;
  const open = ['under_review', 'escalated', 'more_information'].includes(x.status);
  const needsNote = decision && decision !== 'approve';
  return (
    <>
      <PageHeader
        title={x.reference}
        badge={
          <Badge tone={applicationStatus[x.status].tone}>{applicationStatus[x.status].label}</Badge>
        }
        subtitle={`${x.hospital} · ${x.patientRef} · Submitted ${ago(x.submittedAt).toLowerCase()} · Owner: ${x.owner ?? 'unassigned'}`}
        actions={
          open && (
            <>
              {x.owner !== staff.name && (
                <Button variant="ghost" loading={assign.isPending} onClick={() => assign.mutate()}>
                  Assign to me
                </Button>
              )}
              {x.status !== 'escalated' && (
                <Button variant="outline" onClick={() => (decide.reset(), setDecision('escalate'))}>
                  Escalate
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => (decide.reset(), setDecision('request_information'))}
              >
                Request information
              </Button>
              <Button variant="danger" onClick={() => (decide.reset(), setDecision('decline'))}>
                Decline
              </Button>
              <Button onClick={() => (decide.reset(), setDecision('approve'))}>Approve</Button>
            </>
          )
        }
      />
      {decide.isSuccess && (
        <Banner tone="success">{`Recorded: ${applicationStatus[x.status].label.toLowerCase()}. It is in the audit log.`}</Banner>
      )}
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          <Panel title="Financing figures">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['Treatment total', naira(x.treatmentTotal)],
                ['Initial contribution', naira(x.contribution)],
                ['Financed amount', naira(x.financed)],
                ['Repayment period', `${x.months} months`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-background-secondary p-4">
                  <p className="text-xs text-text-secondary">{k}</p>
                  <p className="text-xl font-semibold">{v}</p>
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="Supporting information">
            <ul className="flex flex-col gap-3 text-sm">
              {x.supporting.map((s) => (
                <li key={s.label} className="flex gap-3">
                  {s.ok ? (
                    <Check size={18} className="shrink-0 text-status-success" />
                  ) : (
                    <X size={18} className="shrink-0 text-status-danger" />
                  )}
                  <span>
                    {s.label}
                    <span className="block text-xs text-text-muted">{s.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-text-muted">
              Sources shown are summaries. Opening the full assessment is logged.
            </p>
          </Panel>
          {x.notes.length > 0 && (
            <Panel title="Notes">
              <ul className="flex flex-col gap-3 text-sm">
                {x.notes.map((n) => (
                  <li key={n.at}>
                    <span className="font-medium">{n.by}</span>{' '}
                    <span className="text-xs text-text-muted">{ago(n.at)}</span>
                    <p className="text-text-secondary">{n.text}</p>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
        <Panel title="AI assessment">
          <dl>
            <KeyRow label="Recommendation">
              <Badge tone={recommendation[x.ai.recommendation].tone}>
                {recommendation[x.ai.recommendation].label}
              </Badge>
            </KeyRow>
            <KeyRow label="Confidence">{`${x.ai.confidence}%`}</KeyRow>
          </dl>
          <div
            className="mb-2 h-1.5 overflow-hidden rounded-full bg-background-secondary"
            role="meter"
            aria-label="Confidence"
            aria-valuenow={x.ai.confidence}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full bg-brand-accent" style={{ width: `${x.ai.confidence}%` }} />
          </div>
          <dl>
            <KeyRow label="Model version">{x.ai.model}</KeyRow>
            <KeyRow label="Data freshness">
              <span className="text-status-success">{x.ai.freshness}</span>
            </KeyRow>
          </dl>
          <p className="mt-3 text-xs text-text-muted">
            This is advice only. A staff member makes the decision and it is recorded in the audit
            log.
          </p>
        </Panel>
      </div>
      <Modal
        open={!!decision}
        title={decision ? copy[decision].title : ''}
        onClose={() => setDecision(null)}
        footer={
          decision && (
            <>
              <Button variant="outline" onClick={() => setDecision(null)}>
                Cancel
              </Button>
              <Button
                variant={copy[decision].variant === 'outline' ? 'primary' : copy[decision].variant}
                disabled={!!needsNote && note.trim().length < 5}
                loading={decide.isPending}
                onClick={() => decide.mutate()}
              >
                {copy[decision].label}
              </Button>
            </>
          )
        }
      >
        {decision && <p className="text-sm text-text-secondary">{copy[decision].body}</p>}
        {decide.isError && <Banner tone="danger">{errorMessage(decide.error)}</Banner>}
        {decision && (
          <Field label={copy[decision].field} htmlFor="note" hint="Recorded in the audit log">
            <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        )}
      </Modal>
    </>
  );
}

export default function ApplicationPage() {
  return (
    <AdminShell area="applications" title="Applications" breadcrumb={['Applications', 'Review']}>
      <Application />
    </AdminShell>
  );
}
