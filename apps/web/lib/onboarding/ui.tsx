'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bell,
  Building2,
  Check,
  CircleCheck,
  FileText,
  Landmark,
  LifeBuoy,
  Lock,
  ShieldCheck,
  Upload,
  BadgeDollarSign,
  type LucideIcon,
} from 'lucide-react';
import type { OnboardingApplication, OrgKind } from '@trustlayer/types';
import { Banner, Button, cn } from '@trustlayer/ui-web';
import { currentId, errorMessage, onboardingApi, useMocks } from './api';

export type StepState = 'done' | 'current' | 'upcoming' | 'attention';

export const STEPS: Record<OrgKind, Array<[string, string]>> = {
  hospital: [
    ['Registration', 'Hospital and representative details'],
    ['Verification', 'Upload your documents'],
    ['Review', 'TrustLayer checks them'],
    ['Agreement', 'Accept the hospital agreement'],
    ['Activation', 'Go live and invite staff'],
  ],
  institution: [
    ['Institution', 'Registered business details'],
    ['Verification', 'Business documents and licence'],
    ['Representative', 'Who acts for the institution'],
    ['Plan', 'Choose a subscription'],
    ['Team', 'Invite staff and set roles'],
  ],
};

export const ROUTES: Record<OrgKind, string[]> = {
  hospital: ['', '/documents', '/review', '/agreement', '/active'].map(
    (p) => `/register/hospital${p}`,
  ),
  institution: ['', '/documents', '/representative', '/plan', '/team', '/review', '/active'].map(
    (p) => `/register/institution${p}`,
  ),
};

const ART = {
  hospital: ['/onboarding/hospital.webp', ShieldCheck],
  documents: ['/onboarding/documents.webp', Lock],
  review: ['/onboarding/review.webp', Bell],
  agreement: ['/onboarding/agreement.webp', FileText],
  activated: ['/onboarding/activated.webp', Check],
  institution: ['/onboarding/institution.webp', Landmark],
  plan: ['/onboarding/plan.webp', BadgeDollarSign],
} as const satisfies Record<string, readonly [string, LucideIcon]>;
export type Art = keyof typeof ART;

/** Left brand panel with the step list and a 3D illustration; content on the right. */
export function OnboardingShell({
  kind,
  states,
  art,
  caption,
  children,
}: {
  kind: OrgKind;
  states: StepState[];
  art: Art;
  caption: string;
  children: ReactNode;
}) {
  const [src, CapIcon] = ART[art];
  const steps = STEPS[kind];
  return (
    <div className="min-h-screen bg-background-primary lg:grid lg:grid-cols-[minmax(380px,520px)_1fr]">
      <aside className="relative flex flex-col gap-10 bg-[linear-gradient(180deg,#060c1a_0%,#0b1a33_60%,#101f3d_100%)] px-6 py-8 text-white sm:px-12 lg:sticky lg:top-0 lg:h-screen lg:py-12">
        <div className="flex flex-col items-start gap-6">
          <Link href="/" className="flex items-center gap-3" aria-label="Trustlayer Africa home">
            <svg width="44" height="44" viewBox="0 0 84 84" aria-hidden>
              <rect width="84" height="18" rx="5" fill="#fff" />
              <rect x="10.5" y="33" width="63" height="18" rx="5" fill="#fff" />
              <rect x="21" y="66" width="42" height="18" rx="5" fill="#2dd4bf" />
            </svg>
            <span className="leading-none">
              <span className="block text-[26px] font-bold tracking-tight">Trustlayer</span>
              <span className="block pl-0.5 text-[11px] font-medium tracking-[0.3em] text-[#96a9c6]">
                AFRICA
              </span>
            </span>
          </Link>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-3.5 py-1.5 text-[13px] text-[#dbe6ee]">
            {kind === 'hospital' ? <Building2 size={14} /> : <Landmark size={14} />}
            {kind === 'hospital'
              ? 'TrustLayer Healthcare · Hospital onboarding'
              : 'TrustLayer Credit · Institution onboarding'}
          </span>
        </div>
        <ol className="flex flex-col lg:mt-10">
          {steps.map(([title, sub], i) => {
            const st = states[i] ?? 'upcoming';
            const last = i === steps.length - 1;
            return (
              <li key={title} className="relative flex gap-4 pb-6 last:pb-0">
                {!last && (
                  <span
                    aria-hidden
                    className={cn(
                      'absolute top-8 left-[15px] h-[calc(100%-32px)] w-0.5',
                      st === 'done' ? 'bg-[#2fc9b7]' : 'bg-white/15',
                    )}
                  />
                )}
                <span
                  className={cn(
                    'relative flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                    st === 'done' && 'bg-[#2fc9b7] text-[#06231f]',
                    st === 'current' && 'border-2 border-[#2fc9b7] bg-[#0b1a33] text-white',
                    st === 'attention' && 'bg-[#f04438] text-white',
                    st === 'upcoming' && 'border border-white/25 text-white/50',
                  )}
                  aria-current={st === 'current' ? 'step' : undefined}
                >
                  {st === 'done' ? (
                    <Check size={16} strokeWidth={3} />
                  ) : st === 'attention' ? (
                    '!'
                  ) : (
                    i + 1
                  )}
                </span>
                <span className="pt-0.5">
                  <span
                    className={cn(
                      'block text-base font-semibold',
                      st === 'upcoming' ? 'text-white/55' : 'text-white',
                    )}
                  >
                    {title}
                  </span>
                  <span
                    className={cn(
                      'block text-[13px]',
                      st === 'upcoming' ? 'text-white/40' : 'text-[#c6d3de]',
                    )}
                  >
                    {st === 'attention' && i === 2 && kind === 'hospital'
                      ? 'Needs changes before approval'
                      : sub}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
        <div className="relative mt-auto hidden overflow-hidden rounded-3xl border border-white/10 bg-[#0b1a33] lg:block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="" className="mx-auto w-full max-w-[424px]" />
          <p className="absolute inset-x-4 bottom-4 flex items-center gap-2.5 rounded-2xl border border-white/10 bg-[#060c1a]/85 px-4 py-3 text-[13px] text-white backdrop-blur">
            <CapIcon size={15} className="shrink-0 text-[#6cc8bc]" /> {caption}
          </p>
        </div>
      </aside>
      <main className="px-5 py-8 sm:px-10 lg:px-16">
        <div className="mx-auto flex max-w-[640px] flex-col gap-6">
          <div className="flex items-center justify-end gap-6 text-[13px]">
            <a
              href="mailto:support@trustlayer.africa"
              className="flex items-center gap-1.5 text-text-secondary"
            >
              <LifeBuoy size={15} /> Need help?
            </a>
            <Link href="/" className="font-medium text-brand-accent">
              Save and exit
            </Link>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

export function StepHeading({
  eyebrow,
  title,
  body,
}: {
  eyebrow: string;
  title: string;
  body: string;
}) {
  return (
    <div className="flex flex-col gap-2 pt-4">
      <p className="text-xs font-semibold tracking-wider text-brand-accent uppercase">{eyebrow}</p>
      <h1 className="text-[28px] leading-tight font-bold tracking-tight text-text-primary sm:text-[32px]">
        {title}
      </h1>
      <p className="text-[15px] leading-relaxed text-text-secondary">{body}</p>
    </div>
  );
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'rounded-3xl border border-border-subtle bg-surface-primary p-6 shadow-card sm:p-8',
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Loads (or starts) this browser's draft application for the organisation kind. */
export function useOnboarding(kind: OrgKind, opts: { poll?: boolean } = {}) {
  const qc = useQueryClient();
  const key = ['onboarding', kind];
  const q = useQuery({
    queryKey: key,
    queryFn: async (): Promise<OnboardingApplication> => {
      const id = currentId.get(kind);
      if (id) {
        try {
          return await onboardingApi.get(id);
        } catch {
          currentId.clear(kind);
        }
      }
      const a = await onboardingApi.start(kind);
      currentId.set(kind, a.id);
      return a;
    },
    refetchInterval: (s) => (opts.poll && s.state.data?.status === 'under_review' ? 3000 : false),
  });
  return {
    app: q.data ?? null,
    setApp: (a: OnboardingApplication) => qc.setQueryData(key, a),
    error: q.error ? errorMessage(q.error) : null,
  };
}

/** Runs an API call with busy and error state. */
export function useAction() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = async <T,>(key: string, fn: () => Promise<T>) => {
    setBusy(key);
    setError(null);
    try {
      return await fn();
    } catch (e) {
      setError(errorMessage(e));
      return undefined;
    } finally {
      setBusy(null);
    }
  };
  return { busy, error, run, setError };
}

/** Sends the user to the step that matches the application status, if they are on the wrong one. */
export function useStatusRedirect(app: OnboardingApplication | null, allowed: string[]) {
  const router = useRouter();
  useEffect(() => {
    if (!app) return;
    if (allowed.includes(app.status)) return;
    const r = ROUTES[app.kind];
    if (app.status === 'active') router.replace(r[r.length - 1]!);
    else if (app.status === 'awaiting_agreement') router.replace('/register/hospital/agreement');
    else if (app.status !== 'draft')
      router.replace(r[r.length - (app.kind === 'hospital' ? 3 : 2)]!);
  }, [app, allowed, router]);
}

export function Loading({ error }: { error?: string | null }) {
  return (
    <div className="flex flex-col gap-4 pt-16">
      {error ? (
        <Banner tone="danger">{error}</Banner>
      ) : (
        <>
          <div className="h-4 w-24 animate-pulse rounded bg-background-secondary" />
          <div className="h-9 w-2/3 animate-pulse rounded bg-background-secondary" />
          <div className="h-64 animate-pulse rounded-3xl bg-background-secondary" />
        </>
      )}
    </div>
  );
}

/** One document requirement with upload/replace. */
export function DocumentRow({
  label,
  required,
  fileName,
  issue,
  busy,
  onFile,
}: {
  label: string;
  required: boolean;
  fileName: string | null;
  issue?: string | null;
  busy?: boolean;
  onFile: (name: string) => void;
}) {
  const id = `doc-${label.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <li className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
      <div className="flex items-center gap-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-accent-subtle text-brand-accent">
          <FileText size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-text-primary">{label}</span>
          <span className="block truncate text-xs text-text-muted">
            {fileName ?? `${required ? 'Required' : 'Optional'} · PDF, PNG or JPG, up to 10 MB`}
          </span>
        </span>
        <span
          className={cn(
            'hidden rounded-md border px-2 py-0.5 text-xs font-medium sm:inline',
            issue
              ? 'border-status-danger/30 bg-status-danger-bg text-status-danger'
              : fileName
                ? 'border-status-success/30 bg-status-success-bg text-status-success'
                : 'border-border-default text-text-muted',
          )}
        >
          {issue ? 'Replace' : fileName ? 'Uploaded' : 'Not uploaded'}
        </span>
        <label
          htmlFor={id}
          className={cn(
            'inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border-default px-3 text-xs font-semibold text-text-primary hover:bg-background-secondary',
            busy && 'pointer-events-none opacity-50',
          )}
        >
          <Upload size={14} /> {fileName ? 'Replace' : 'Upload'}
        </label>
        <input
          id={id}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            if (f.size > 10 * 1024 * 1024) return alertSize();
            onFile(f.name);
            e.target.value = '';
          }}
        />
      </div>
      {issue && (
        <p className="rounded-lg bg-status-danger-bg px-3 py-2 text-xs text-status-danger">
          {issue}
        </p>
      )}
    </li>
  );
}
const alertSize = () => window.dispatchEvent(new CustomEvent('tl-file-too-large'));

/** Review timeline for submitted applications. */
export function ReviewTimeline({ app }: { app: OnboardingApplication }) {
  return (
    <ol className="flex flex-col">
      {app.checks.map((c, i) => (
        <li key={c.key} className="relative flex gap-4 pb-5 last:pb-0">
          {i < app.checks.length - 1 && (
            <span
              aria-hidden
              className={cn(
                'absolute top-7 left-[11px] h-[calc(100%-24px)] w-0.5',
                c.state === 'done' ? 'bg-brand-accent' : 'bg-border-default',
              )}
            />
          )}
          <span
            className={cn(
              'relative flex size-6 shrink-0 items-center justify-center rounded-full',
              c.state === 'done' && 'bg-brand-accent text-white',
              c.state === 'active' && 'border-2 border-brand-accent bg-surface-primary',
              c.state === 'failed' && 'bg-status-danger text-white',
              c.state === 'waiting' && 'border border-border-default bg-surface-primary',
            )}
          >
            {c.state === 'done' && <Check size={13} strokeWidth={3} />}
            {c.state === 'active' && <span className="size-2 rounded-full bg-brand-accent" />}
            {c.state === 'failed' && <span className="text-[11px] font-bold">!</span>}
          </span>
          <span>
            <span
              className={cn(
                'block text-sm font-semibold',
                c.state === 'waiting' ? 'text-text-secondary' : 'text-text-primary',
              )}
            >
              {c.title}
            </span>
            <span className="block text-xs text-text-muted">{c.body}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Mock mode only: buttons that stand in for TrustLayer compliance deciding in the admin console. */
export function DemoDecision({
  app,
  onChange,
}: {
  app: OnboardingApplication;
  onChange: (a: OnboardingApplication) => void;
}) {
  const { busy, run } = useAction();
  if (!useMocks) return null;
  const go = (d: 'approve' | 'more_information' | 'reject') =>
    run(d, () => onboardingApi.demoDecision(app.id, d)).then((a) => a && onChange(a));
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-border-default p-4">
      <p className="text-xs text-text-muted">
        Demo only. In the live product, TrustLayer compliance decides in the admin console.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          loading={busy === 'approve'}
          onClick={() => go('approve')}
        >
          <CircleCheck size={14} /> Approve
        </Button>
        <Button
          size="sm"
          variant="outline"
          loading={busy === 'more_information'}
          onClick={() => go('more_information')}
        >
          Ask for one more document
        </Button>
        <Button
          size="sm"
          variant="outline"
          loading={busy === 'reject'}
          onClick={() => go('reject')}
        >
          Not approved
        </Button>
      </div>
    </div>
  );
}

export const fmtDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';
