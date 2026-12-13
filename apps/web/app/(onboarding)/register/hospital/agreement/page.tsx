'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import { Banner, Button, Checkbox, cn } from '@trustlayer/ui-web';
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

const CLAUSES: Array<[string, string[]]> = [
  [
    'Settlement conditions',
    [
      'TrustLayer settles the full approved treatment amount to your verified settlement account.',
      'The approved amount cannot be changed after approval without an authorised amendment.',
      'You can see settlement status and transaction references for every request in your portal.',
    ],
  ],
  [
    'Responsibilities',
    [
      'You submit accurate bills and treatment estimates for each financing request.',
      'TrustLayer assesses the patient and collects repayments. You never chase instalments.',
      'Only staff you invite can act for the hospital, within the role you give them.',
    ],
  ],
  [
    'Patient billing requirements',
    [
      'Every request carries a unique bill reference and an itemised invoice or estimate.',
      'The patient pays their initial contribution through TrustLayer before settlement.',
      'You do not charge the patient again for the amount TrustLayer settles.',
    ],
  ],
  [
    'Refund and cancellation',
    [
      'If treatment does not go ahead, you refund the settled amount to TrustLayer within 14 days.',
      'Requests can be cancelled before settlement at no cost.',
      'Partial refunds follow the same route and show in your reports.',
    ],
  ],
  [
    'Dispute management',
    [
      'Raise settlement disputes from the portal with the transaction reference.',
      'Operations replies within two working days and keeps a written record.',
      'Amounts under dispute are held, not reversed, until resolved.',
    ],
  ],
  [
    'Data processing',
    [
      'You share only the billing information needed for financing and settlement.',
      'You never see the patient’s financial details or assessment reasons.',
      'Both parties follow the Nigeria Data Protection Act 2023.',
    ],
  ],
  [
    'Service fees',
    [
      'Any service fee is agreed in writing before your first settlement.',
      'Fees show on each settlement receipt. There are no hidden deductions.',
      'TrustLayer gives 30 days’ notice of any change.',
    ],
  ],
];

/** HO4 Agreement */
export default function AgreementPage() {
  const router = useRouter();
  const { app, error } = useOnboarding('hospital');
  useStatusRedirect(app, ['awaiting_agreement']);
  const { busy, error: actionError, run } = useAction();
  const [open, setOpen] = useState(0);
  const [read, setRead] = useState<Set<number>>(new Set([0]));
  const [authorised, setAuthorised] = useState(false);
  const [title, points] = CLAUSES[open]!;
  const allRead = read.size === CLAUSES.length;

  const download = () => {
    const text = CLAUSES.map(([t, p]) => `${t}\n${p.map((x) => `- ${x}`).join('\n')}`).join('\n\n');
    const url = URL.createObjectURL(
      new Blob([`TrustLayer hospital agreement (summary)\n\n${text}\n`], { type: 'text/plain' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'TrustLayer hospital agreement summary.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <OnboardingShell
      kind="hospital"
      states={['done', 'done', 'done', 'current']}
      art="agreement"
      caption="Plain-language summary beside every clause."
    >
      {!app ? (
        <Loading error={error} />
      ) : (
        <>
          <StepHeading
            eyebrow="Step 4 of 5"
            title="Review and accept the hospital agreement"
            body="Your documents are verified. Read each section, then accept on behalf of the hospital."
          />
          <Panel className="flex flex-col gap-6">
            <div className="grid gap-5 md:grid-cols-[200px_1fr]">
              <ul
                className="flex gap-1 overflow-x-auto md:flex-col"
                role="tablist"
                aria-label="Agreement sections"
              >
                {CLAUSES.map(([t], i) => (
                  <li key={t}>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={open === i}
                      onClick={() => {
                        setOpen(i);
                        setRead((s) => new Set(s).add(i));
                      }}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] whitespace-nowrap',
                        open === i
                          ? 'bg-brand-accent-subtle font-medium text-brand-accent'
                          : 'text-text-secondary hover:bg-background-secondary',
                      )}
                    >
                      {read.has(i) ? (
                        <Check size={14} className="shrink-0 text-brand-accent" />
                      ) : (
                        <span className="size-3.5 shrink-0" />
                      )}
                      {t}
                    </button>
                  </li>
                ))}
              </ul>
              <div
                className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-background-primary p-5"
                role="tabpanel"
              >
                <h2 className="font-semibold text-text-primary">{title}</h2>
                <ul className="flex flex-col gap-3">
                  {points.map((p) => (
                    <li key={p} className="flex gap-2.5 text-sm text-text-secondary">
                      <Check size={15} className="mt-0.5 shrink-0 text-brand-accent" /> {p}
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-text-muted">
                  Full legal text for this section is provided by TrustLayer and confirmed with your
                  compliance contact.
                </p>
              </div>
            </div>
            {!allRead && (
              <p className="text-xs text-text-muted">
                Open every section to continue ({read.size} of {CLAUSES.length} read).
              </p>
            )}
            <Checkbox
              label="I am authorised to accept this agreement for the hospital"
              checked={authorised}
              onChange={(e) => setAuthorised(e.target.checked)}
            />
            {actionError && <Banner tone="danger">{actionError}</Banner>}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button variant="outline" onClick={download}>
                Download copy
              </Button>
              <Button
                disabled={!authorised || !allRead}
                loading={busy === 'accept'}
                onClick={async () => {
                  const a = await run('accept', () => onboardingApi.acceptAgreement(app.id));
                  if (a) router.push('/register/hospital/active');
                }}
              >
                Accept and continue
              </Button>
            </div>
          </Panel>
        </>
      )}
    </OnboardingShell>
  );
}
