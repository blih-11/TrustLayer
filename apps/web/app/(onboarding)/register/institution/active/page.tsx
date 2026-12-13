'use client';
import Link from 'next/link';
import { CreditCard, KeyRound, Search, Send } from 'lucide-react';
import { Badge, Banner, Button, buttonClass } from '@trustlayer/ui-web';
import { currentId, onboardingApi } from '../../../../../lib/onboarding/api';
import {
  Loading,
  OnboardingShell,
  Panel,
  StepHeading,
  useAction,
  useOnboarding,
  useStatusRedirect,
} from '../../../../../lib/onboarding/ui';

/** IO7 Activated */
export default function InstitutionActivePage() {
  const { app, setApp, error } = useOnboarding('institution');
  useStatusRedirect(app, ['active']);
  const { busy, error: actionError, run } = useAction();
  const done = () => currentId.clear('institution');
  const n = app?.invites.length ?? 0;

  return (
    <OnboardingShell
      kind="institution"
      states={['done', 'done', 'done', 'done', 'done']}
      art="activated"
      caption="Every assessment starts with the borrower’s consent."
    >
      {!app ? (
        <Loading error={error} />
      ) : (
        <>
          <StepHeading
            eyebrow="Verified"
            title="Your institution is verified"
            body="You now have administrator access. Finish setting up so your team can start assessing borrowers."
          />
          <Panel className="flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-text-primary">Get set up</h2>
              <Badge tone="success">Account active</Badge>
            </div>
            <ul className="flex flex-col divide-y divide-border-subtle">
              <li className="flex items-center gap-4 py-4 first:pt-0">
                <Icon I={Send} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">Send team invitations</span>
                  <span className="block text-xs text-text-muted">
                    {app.invitesSentAt
                      ? `${n} ${n === 1 ? 'invitation' : 'invitations'} sent.`
                      : `${n} ${n === 1 ? 'person is' : 'people are'} ready to invite.`}
                  </span>
                </span>
                {app.invitesSentAt ? (
                  <Badge tone="success">Sent</Badge>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    loading={busy === 'invite'}
                    onClick={() =>
                      run('invite', () => onboardingApi.sendInvites(app.id, app.invites)).then(
                        (a) => a && setApp(a),
                      )
                    }
                  >
                    Send invites
                  </Button>
                )}
              </li>
              <Step
                I={Search}
                title="Request your first assessment"
                body="Enter the borrower’s details and start consent collection."
                href="/lender/assessments/new"
                cta="New assessment"
                onClick={done}
              />
              {app.plan !== 'starter' && (
                <Step
                  I={KeyRound}
                  title="Set up API access"
                  body="Create credentials and configure webhooks."
                  href="/lender/api"
                  cta="Open API setup"
                  onClick={done}
                />
              )}
            </ul>
            {actionError && <Banner tone="danger">{actionError}</Banner>}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link href="/lender/billing" onClick={done} className={buttonClass('ghost')}>
                <CreditCard size={15} /> Review billing
              </Link>
              <Link
                href="/lender/sign-in?registered=1"
                onClick={done}
                className={buttonClass('primary')}
              >
                Go to dashboard
              </Link>
            </div>
          </Panel>
        </>
      )}
    </OnboardingShell>
  );
}

function Icon({ I }: { I: typeof Send }) {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-accent-subtle text-brand-accent">
      <I size={18} />
    </span>
  );
}

function Step({
  I,
  title,
  body,
  href,
  cta,
  onClick,
}: {
  I: typeof Send;
  title: string;
  body: string;
  href: string;
  cta: string;
  onClick: () => void;
}) {
  return (
    <li className="flex items-center gap-4 py-4 last:pb-0">
      <Icon I={I} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-xs text-text-muted">{body}</span>
      </span>
      <Link href={href} onClick={onClick} className={buttonClass('outline', 'sm')}>
        {cta}
      </Link>
    </li>
  );
}
