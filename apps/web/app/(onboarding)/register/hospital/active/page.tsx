'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Stethoscope, UserRound, Wallet } from 'lucide-react';
import { Badge, Banner, Button, Input, buttonClass } from '@trustlayer/ui-web';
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

const ROLES = [
  [
    'finance_officer',
    'Finance officer',
    'Creates bills, confirms deposits, tracks settlement and reconciles.',
    Wallet,
  ],
  ['front_desk', 'Front desk', 'Registers patients and starts financing applications.', UserRound],
  [
    'medical_staff',
    'Medical staff',
    'Sees only the treatment and billing information they need.',
    Stethoscope,
  ],
] as const;

/** HO5 Activated */
export default function HospitalActivePage() {
  const { app, setApp, error } = useOnboarding('hospital');
  useStatusRedirect(app, ['active']);
  const { busy, error: actionError, run } = useAction();
  const [emails, setEmails] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const sent = new Set(app?.invites.map((i) => i.role));
  const valid = (e?: string) => !!e && /^\S+@\S+\.\S+$/.test(e);

  const invite = async (role: string) => {
    if (!app || !valid(emails[role])) return;
    const list = [...app.invites.filter((i) => i.role !== role), { role, email: emails[role]! }];
    const a = await run(role, () => onboardingApi.sendInvites(app.id, list));
    if (a) {
      setApp(a);
      setEditing(null);
    }
  };
  const done = () => currentId.clear('hospital');

  return (
    <OnboardingShell
      kind="hospital"
      states={['done', 'done', 'done', 'done', 'done']}
      art="activated"
      caption="Your hospital can now submit financing requests."
    >
      {!app ? (
        <Loading error={error} />
      ) : (
        <>
          <StepHeading
            eyebrow="All steps complete"
            title="Your hospital account is active"
            body="You now have administrator access. Invite your team and assign roles so they can start financing requests."
          />
          <Panel className="flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-text-primary">Invite your team</h2>
              <Badge tone="success">Account active</Badge>
            </div>
            <ul className="flex flex-col divide-y divide-border-subtle">
              {ROLES.map(([key, title, body, Icon]) => (
                <li key={key} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-4">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-accent-subtle text-brand-accent">
                      <Icon size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-text-primary">{title}</span>
                      <span className="block text-xs text-text-muted">
                        {sent.has(key)
                          ? `Invitation sent to ${app.invites.find((i) => i.role === key)!.email}`
                          : body}
                      </span>
                    </span>
                    {sent.has(key) ? (
                      <Badge tone="success">Invited</Badge>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => setEditing(key)}>
                        Invite
                      </Button>
                    )}
                  </div>
                  {editing === key && (
                    <form
                      className="flex gap-2 pl-14"
                      onSubmit={(e) => {
                        e.preventDefault();
                        invite(key);
                      }}
                    >
                      <Input
                        type="email"
                        autoFocus
                        aria-label={`${title} work email`}
                        placeholder="name@hospital.com"
                        value={emails[key] ?? ''}
                        onChange={(e) => setEmails({ ...emails, [key]: e.target.value })}
                      />
                      <Button
                        type="submit"
                        size="sm"
                        disabled={!valid(emails[key])}
                        loading={busy === key}
                      >
                        Send
                      </Button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
            {actionError && <Banner tone="danger">{actionError}</Banner>}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link
                href="/hospital/sign-in?registered=1"
                onClick={done}
                className={buttonClass('ghost')}
              >
                Invite later
              </Link>
              <Link
                href="/hospital/sign-in?registered=1"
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
