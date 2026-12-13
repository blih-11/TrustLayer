'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, X } from 'lucide-react';
import type { Invite } from '@trustlayer/types';
import { Banner, Button, Input, Select, buttonClass } from '@trustlayer/ui-web';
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

const ROLES: Array<[string, string]> = [
  [
    'Institutional administrator',
    'Manages the institution account, staff, permissions, usage and billing.',
  ],
  ['Credit analyst', 'Requests assessments and reviews authorised reports.'],
  ['Institutional API administrator', 'Manages API credentials, integrations, webhooks and usage.'],
];

/** IO5 Team and roles */
export default function TeamPage() {
  const router = useRouter();
  const { app, error } = useOnboarding('institution');
  useStatusRedirect(app, ['draft']);
  const { busy, error: actionError, run } = useAction();
  const [rows, setRows] = useState<Invite[]>([{ email: '', role: ROLES[0]![0] }]);
  const [tried, setTried] = useState(false);
  const [loaded, setLoaded] = useState<string | null>(null);
  if (app && loaded !== app.id) {
    setLoaded(app.id);
    if (app.invites.length) setRows(app.invites);
    else if (app.representative?.email)
      setRows([{ email: app.representative.email, role: ROLES[0]![0] }]);
  }

  const bad = (e: string) => !/^\S+@\S+\.\S+$/.test(e);
  const filled = rows.filter((r) => r.email.trim());
  const valid =
    filled.length > 0 &&
    filled.every((r) => !bad(r.email)) &&
    filled.some((r) => r.role === ROLES[0]![0]);

  return (
    <OnboardingShell
      kind="institution"
      states={['done', 'done', 'done', 'done', 'current']}
      art="institution"
      caption="Each person sees only what their role allows."
    >
      {!app ? (
        <Loading error={error} />
      ) : (
        <>
          <StepHeading
            eyebrow="Step 5 of 5"
            title="Invite your team"
            body="Add the people who will assess borrowers and manage your account. Invitations are sent after your institution is verified."
          />
          <Panel className="flex flex-col gap-5">
            <ul className="flex flex-col gap-3">
              {rows.map((r, i) => (
                <li key={i} className="grid gap-2 sm:grid-cols-[1fr_260px_auto]">
                  <Input
                    type="email"
                    aria-label={`Person ${i + 1} work email`}
                    placeholder="name@institution.com"
                    invalid={tried && !!r.email && bad(r.email)}
                    value={r.email}
                    onChange={(e) =>
                      setRows(rows.map((x, j) => (j === i ? { ...x, email: e.target.value } : x)))
                    }
                  />
                  <Select
                    aria-label={`Person ${i + 1} role`}
                    value={r.role}
                    onChange={(e) =>
                      setRows(rows.map((x, j) => (j === i ? { ...x, role: e.target.value } : x)))
                    }
                  >
                    {ROLES.map(([t]) => (
                      <option key={t}>{t}</option>
                    ))}
                  </Select>
                  <button
                    type="button"
                    aria-label={`Remove person ${i + 1}`}
                    disabled={rows.length === 1}
                    onClick={() => setRows(rows.filter((_, j) => j !== i))}
                    className="flex size-10 items-center justify-center rounded-lg text-text-muted hover:bg-background-secondary disabled:opacity-30"
                  >
                    <X size={16} />
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setRows([...rows, { email: '', role: ROLES[1]![0] }])}
              className="flex items-center gap-1.5 self-start text-sm font-semibold text-brand-accent"
            >
              <Plus size={16} /> Add another person
            </button>
            <dl className="grid gap-3 rounded-2xl bg-background-primary p-4 sm:grid-cols-3">
              {ROLES.map(([t, b]) => (
                <div key={t}>
                  <dt className="text-sm font-semibold text-text-primary">{t}</dt>
                  <dd className="text-xs text-text-muted">{b}</dd>
                </div>
              ))}
            </dl>
            {(actionError || (tried && !valid)) && (
              <Banner tone={actionError ? 'danger' : 'warning'}>
                {actionError ??
                  'Add at least one institutional administrator, with a valid email for everyone.'}
              </Banner>
            )}
            <div className="flex items-center justify-between gap-3">
              <Link href="/register/institution/plan" className={buttonClass('outline')}>
                Back
              </Link>
              <Button
                loading={busy === 'submit'}
                onClick={async () => {
                  setTried(true);
                  if (!valid) return;
                  const a = await run('submit', async () => {
                    await onboardingApi.update(app.id, { invites: filled });
                    return onboardingApi.submit(app.id);
                  });
                  if (a) router.push('/register/institution/review');
                }}
              >
                Submit for verification
              </Button>
            </div>
          </Panel>
        </>
      )}
    </OnboardingShell>
  );
}
