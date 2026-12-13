'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Sparkles } from 'lucide-react';
import { Badge, Banner, Button, buttonClass, cn } from '@trustlayer/ui-web';
import { onboardingApi } from '../../../../../lib/onboarding/api';
import {
  Loading,
  OnboardingShell,
  Panel,
  StepHeading,
  useAction,
  useOnboarding,
  useStatusRedirect,
} from '../../../../../lib/onboarding/ui';

type Plan = 'starter' | 'professional' | 'enterprise';
const PLANS: Array<[Plan, string, string, string[]]> = [
  [
    'starter',
    'Starter',
    'Dashboard assessments and reports for smaller lending teams.',
    ['Dashboard', 'Reports', 'Up to 5 staff'],
  ],
  [
    'professional',
    'Professional',
    'Everything in Starter, plus API access to run assessments from your own systems.',
    ['API and webhooks', 'Usage reports', 'Up to 25 staff'],
  ],
  [
    'enterprise',
    'Enterprise',
    'Custom integration and dedicated support for larger institutions.',
    ['Custom integration', 'Dedicated support', 'Custom limits'],
  ],
];

/** IO4 Plan and premium add-on */
export default function PlanPage() {
  const router = useRouter();
  const { app, error } = useOnboarding('institution');
  useStatusRedirect(app, ['draft']);
  const { busy, error: actionError, run } = useAction();
  const [plan, setPlan] = useState<Plan>('professional');
  const [notify, setNotify] = useState(false);
  const [loaded, setLoaded] = useState<string | null>(null);
  if (app && loaded !== app.id) {
    setLoaded(app.id);
    if (app.plan) setPlan(app.plan);
  }

  return (
    <OnboardingShell
      kind="institution"
      states={['done', 'done', 'done', 'current']}
      art="plan"
      caption="Pricing is confirmed with you before any billing."
    >
      {!app ? (
        <Loading error={error} />
      ) : (
        <>
          <StepHeading
            eyebrow="Step 4 of 5"
            title="Choose your plan"
            body="Pick the plan that fits how your team assesses borrowers. You can add optional intelligence services later."
          />
          <Panel className="flex flex-col gap-4">
            <div role="radiogroup" aria-label="Plan" className="flex flex-col gap-3">
              {PLANS.map(([key, name, body, features]) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={plan === key}
                  onClick={() => setPlan(key)}
                  className={cn(
                    'flex gap-4 rounded-2xl border p-5 text-left transition',
                    plan === key
                      ? 'border-brand-accent bg-brand-accent-subtle/60 ring-1 ring-brand-accent'
                      : 'border-border-default hover:bg-background-primary',
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2',
                      plan === key ? 'border-brand-accent' : 'border-border-default',
                    )}
                  >
                    {plan === key && <span className="size-2.5 rounded-full bg-brand-accent" />}
                  </span>
                  <span className="flex-1">
                    <span className="flex items-center gap-2 font-semibold text-text-primary">
                      {name}
                      {key === 'professional' && <Badge tone="success">Recommended</Badge>}
                    </span>
                    <span className="mt-1 block text-sm text-text-secondary">{body}</span>
                    <span className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                      {features.map((f) => (
                        <span
                          key={f}
                          className="flex items-center gap-1.5 text-xs text-text-secondary"
                        >
                          <Check size={13} className="text-brand-accent" /> {f}
                        </span>
                      ))}
                    </span>
                  </span>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-[#0a1327] p-5 text-white">
              <Sparkles size={20} className="shrink-0 text-[#6cc8bc]" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 font-semibold">
                  Premium financial intelligence
                  <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-medium">
                    Coming soon
                  </span>
                </span>
                <span className="block text-sm text-[#c6d3de]">
                  Advanced cash-flow insights and portfolio analytics. Optional, added later.
                </span>
              </span>
              <Button
                size="sm"
                variant={notify ? 'secondary' : 'outline'}
                onClick={() => setNotify(true)}
              >
                {notify ? 'We will tell you' : 'Notify me'}
              </Button>
            </div>
            <p className="text-xs text-text-muted">
              Plan names and limits are illustrative until commercial pricing is confirmed.
            </p>
            {actionError && <Banner tone="danger">{actionError}</Banner>}
            <div className="flex items-center justify-between gap-3">
              <Link href="/register/institution/representative" className={buttonClass('outline')}>
                Back
              </Link>
              <Button
                loading={busy === 'next'}
                onClick={async () => {
                  const a = await run('next', () => onboardingApi.update(app.id, { plan }));
                  if (a) router.push('/register/institution/team');
                }}
              >
                Continue to team
              </Button>
            </div>
          </Panel>
        </>
      )}
    </OnboardingShell>
  );
}
