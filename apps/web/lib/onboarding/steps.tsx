'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { OrgKind } from '@trustlayer/types';
import { Badge, Banner, Button, buttonClass } from '@trustlayer/ui-web';
import { onboardingApi } from './api';
import {
  DemoDecision,
  DocumentRow,
  Loading,
  OnboardingShell,
  Panel,
  ROUTES,
  StepHeading,
  ReviewTimeline,
  fmtDate,
  useAction,
  useOnboarding,
  useStatusRedirect,
  type StepState,
} from './ui';

const tooBig = 'That file is larger than 10 MB. Upload a smaller copy.';

/** HO2 / IO2: upload verification documents. */
export function DocumentsStep({ kind }: { kind: OrgKind }) {
  const router = useRouter();
  const { app, setApp, error } = useOnboarding(kind);
  useStatusRedirect(app, ['draft']);
  const { busy, error: actionError, run, setError } = useAction();
  const [tried, setTried] = useState(false);
  useEffect(() => {
    const h = () => setError(tooBig);
    window.addEventListener('tl-file-too-large', h);
    return () => window.removeEventListener('tl-file-too-large', h);
  }, [setError]);

  const missing = app?.documents.filter((d) => d.required && !d.fileName) ?? [];
  const next = async () => {
    if (!app) return;
    setTried(true);
    if (missing.length) return;
    if (kind === 'institution') return router.push(ROUTES.institution[2]!);
    const a = await run('submit', () => onboardingApi.submit(app.id));
    if (a) router.push('/register/hospital/review');
  };

  return (
    <OnboardingShell
      kind={kind}
      states={['done', 'current']}
      art="documents"
      caption={
        kind === 'hospital'
          ? 'Documents are encrypted and seen only by compliance.'
          : 'Reviewed by TrustLayer compliance before activation.'
      }
    >
      {!app ? (
        <Loading error={error} />
      ) : (
        <>
          <StepHeading
            eyebrow="Step 2 of 5"
            title={kind === 'hospital' ? 'Verify your hospital' : 'Verify your business'}
            body={`Upload clear copies of each document. Requirements depend on your ${kind === 'hospital' ? 'hospital category' : 'institution type'} and are confirmed by compliance.`}
          />
          <Panel className="flex flex-col gap-5">
            <ul className="flex flex-col divide-y divide-border-subtle">
              {app.documents.map((d) => (
                <DocumentRow
                  key={d.key}
                  label={d.label}
                  required={d.required}
                  fileName={d.fileName}
                  busy={busy === d.key}
                  onFile={(name) =>
                    run(d.key, () => onboardingApi.upload(app.id, d.key, name)).then(
                      (a) => a && setApp(a),
                    )
                  }
                />
              ))}
            </ul>
            <Banner tone="info">
              {kind === 'hospital'
                ? 'Account name must match your registered hospital name. We confirm it with your bank before approval.'
                : 'Your documents are encrypted and used only to verify your institution.'}
            </Banner>
            {actionError && <Banner tone="danger">{actionError}</Banner>}
            {tried && missing.length > 0 && (
              <Banner tone="warning">
                Still needed: {missing.map((d) => d.label.toLowerCase()).join(', ')}.
              </Banner>
            )}
            <div className="flex items-center justify-between gap-3">
              <Link href={ROUTES[kind][0]!} className={buttonClass('outline')}>
                Back
              </Link>
              <Button loading={busy === 'submit'} onClick={next}>
                {kind === 'hospital' ? 'Submit for review' : 'Continue'}
              </Button>
            </div>
          </Panel>
        </>
      )}
    </OnboardingShell>
  );
}

/** HO3-a / HO3-b / IO6: the application is with TrustLayer compliance. */
export function ReviewStep({ kind }: { kind: OrgKind }) {
  const router = useRouter();
  const { app, setApp, error } = useOnboarding(kind, { poll: true });
  useStatusRedirect(app, ['under_review', 'more_information', 'changes_requested']);
  const { busy, error: actionError, run } = useAction();

  useEffect(() => {
    if (app?.status === 'awaiting_agreement') router.replace('/register/hospital/agreement');
    if (app?.status === 'active') router.replace(ROUTES[kind][ROUTES[kind].length - 1]!);
  }, [app?.status, kind, router]);

  const rejected = app?.status === 'changes_requested';
  const states: StepState[] =
    kind === 'hospital'
      ? ['done', 'done', rejected ? 'attention' : 'current']
      : ['done', 'done', 'done', 'done', 'done'];
  const issues = app?.documents.filter((d) => d.issue) ?? [];
  const upload = (key: string, name: string) =>
    app && run(key, () => onboardingApi.upload(app.id, key, name)).then((a) => a && setApp(a));

  return (
    <OnboardingShell
      kind={kind}
      states={states}
      art={rejected ? 'documents' : 'review'}
      caption={
        rejected
          ? 'Your details are saved. Fix and resubmit anytime.'
          : 'We email you at every step of the review.'
      }
    >
      {!app ? (
        <Loading error={error} />
      ) : (
        <>
          <StepHeading
            eyebrow={kind === 'hospital' ? 'Step 3 of 5' : 'Submitted'}
            title={
              rejected
                ? 'We could not approve this application yet'
                : kind === 'hospital'
                  ? 'We are reviewing your application'
                  : 'Your application is with TrustLayer compliance'
            }
            body={
              rejected
                ? 'Nothing is lost. Fix the points below and resubmit. You do not need to start again.'
                : kind === 'hospital'
                  ? 'You do not need to wait on this page. We will notify you by email and in the portal when something changes.'
                  : 'Your plan and team are saved. We will email you when your institution is verified. You do not need to wait on this page.'
            }
          />
          <Panel className="flex flex-col gap-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-text-primary">
                  Application {app.reference}
                </h2>
                <p className="text-xs text-text-muted">
                  {rejected
                    ? `Reviewed ${fmtDate(app.reviewedAt)} by TrustLayer compliance`
                    : `Submitted ${fmtDate(app.submittedAt)} by the authorised representative`}
                </p>
              </div>
              <Badge tone={rejected ? 'danger' : 'warning'}>
                {rejected ? 'Not approved' : 'Under review'}
              </Badge>
            </div>
            {rejected ? (
              <div className="flex flex-col gap-3">
                <p className="text-sm font-semibold text-text-primary">What needs to change</p>
                <ul className="flex flex-col gap-3">
                  {issues.map((d) => (
                    <li
                      key={d.key}
                      className="flex flex-col gap-3 rounded-2xl border border-status-danger/25 bg-status-danger-bg p-4 sm:flex-row sm:items-center"
                    >
                      <span className="flex-1 text-sm text-text-primary">
                        <span className="block font-semibold">{d.issue!.split('. ')[0]}</span>
                        <span className="text-text-secondary">
                          {d.issue!.split('. ').slice(1).join('. ')}
                        </span>
                      </span>
                      <ReplaceButton busy={busy === d.key} onFile={(n) => upload(d.key, n)} />
                    </li>
                  ))}
                  {issues.length === 0 && (
                    <li className="text-sm text-status-success">
                      All flagged documents are replaced. Resubmit when you are ready.
                    </li>
                  )}
                </ul>
              </div>
            ) : (
              <ReviewTimeline app={app} />
            )}
            {kind === 'institution' && !rejected && (
              <dl className="grid grid-cols-2 gap-4 rounded-2xl bg-background-primary p-4 text-sm">
                <div>
                  <dt className="text-xs text-text-muted">Plan</dt>
                  <dd className="font-semibold capitalize">{app.plan}</dd>
                </div>
                <div>
                  <dt className="text-xs text-text-muted">Team</dt>
                  <dd className="font-semibold">
                    {app.invites.length} {app.invites.length === 1 ? 'invitation' : 'invitations'}{' '}
                    ready
                  </dd>
                </div>
              </dl>
            )}
            {actionError && <Banner tone="danger">{actionError}</Banner>}
            {rejected && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <a href="mailto:support@trustlayer.africa" className={buttonClass('ghost')}>
                  Contact support
                </a>
                <Button
                  disabled={issues.length > 0}
                  loading={busy === 'resubmit'}
                  onClick={() =>
                    run('resubmit', () => onboardingApi.submit(app.id)).then((a) => a && setApp(a))
                  }
                >
                  Fix and resubmit
                </Button>
              </div>
            )}
          </Panel>
          {app.status === 'more_information' && app.requestedDocument && (
            <div className="flex flex-col gap-4 rounded-3xl border-2 border-brand-accent bg-surface-primary p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-text-primary">
                  {app.requestedDocument.title}
                </h2>
                <Badge tone="danger">Action needed</Badge>
              </div>
              <p className="text-sm text-text-secondary">{app.requestedDocument.body}</p>
              <div className="flex flex-wrap items-center gap-3">
                <ReplaceButton
                  primary
                  label="Upload document"
                  busy={busy === app.requestedDocument.key}
                  onFile={(n) => upload(app.requestedDocument!.key, n)}
                />
                <a href="mailto:support@trustlayer.africa" className={buttonClass('ghost')}>
                  View requirements
                </a>
              </div>
            </div>
          )}
          {app.status === 'under_review' && <DemoDecision app={app} onChange={setApp} />}
        </>
      )}
    </OnboardingShell>
  );
}

function ReplaceButton({
  onFile,
  busy,
  primary,
  label = 'Replace document',
}: {
  onFile: (name: string) => void;
  busy?: boolean;
  primary?: boolean;
  label?: string;
}) {
  return (
    <label
      className={buttonClass(
        primary ? 'primary' : 'outline',
        'md',
        busy ? 'pointer-events-none opacity-50' : 'cursor-pointer',
      )}
    >
      {label}
      <input
        type="file"
        accept=".pdf,.png,.jpg,.jpeg"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f.name);
          e.target.value = '';
        }}
      />
    </label>
  );
}
