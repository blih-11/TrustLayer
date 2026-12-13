'use client';
import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Hospital } from 'lucide-react';
import { Banner, Button, buttonClass } from '@trustlayer/ui-web';
import { api, errorMessage, flow } from '../../../../lib/user/api';
import { AuthShell, Heading } from '../../../../lib/user/ui';

const naira = (n: number) => `₦${n.toLocaleString('en-NG')}`;

/** WH1 Hospital link: /health/start?ref=HF-2026-0001 */
export default function Start() {
  return (
    <Suspense
      fallback={
        <AuthShell product="health">
          <Heading title="Loading your request…" />
        </AuthShell>
      }
    >
      <StartInner />
    </Suspense>
  );
}

function StartInner() {
  const router = useRouter();
  const ref = useSearchParams().get('ref') ?? '';
  const [typed, setTyped] = useState('');
  const preview = useQuery({
    queryKey: ['request', ref],
    queryFn: () => api.health.requestPreview(ref),
    enabled: !!ref,
    retry: false,
  });

  if (!ref) {
    return (
      <AuthShell product="health" back="/">
        <Heading
          title="Open your hospital request"
          body="Enter the reference on the message or QR code your hospital gave you."
        />
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (typed.trim())
              router.push(`/health/start?ref=${encodeURIComponent(typed.trim().toUpperCase())}`);
          }}
        >
          <input
            aria-label="Reference"
            placeholder="HF-2026-0001"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            className="min-h-11 rounded-xl border border-border-default bg-surface-primary px-4 text-sm uppercase outline-none focus:border-brand-accent"
          />
          <Button type="submit">Find my request</Button>
        </form>
        <Link href="/health/sign-in" className={buttonClass('ghost')}>
          I already have an account
        </Link>
      </AuthShell>
    );
  }

  const r = preview.data;
  const go = () => {
    flow.clear();
    flow.set({ reference: ref });
  };
  return (
    <AuthShell product="health" back="/">
      <Heading
        title="Continue your financing request"
        body="Your hospital started a request for you. Pay part now and spread the rest."
      />
      {preview.isError && <Banner tone="danger">{errorMessage(preview.error)}</Banner>}
      {preview.isPending && <p className="text-sm text-text-muted">Loading your request…</p>}
      {r && (
        <div className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-primary p-5">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl bg-brand-accent-subtle text-brand-accent">
              <Hospital size={20} />
            </span>
            <div>
              <p className="font-semibold text-text-primary">{r.hospitalName}</p>
              <p className="text-xs text-text-muted">Reference {r.reference}</p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-text-muted">Treatment total</dt>
              <dd className="font-semibold text-text-primary">{naira(r.treatmentTotal)}</dd>
            </div>
            <div>
              <dt className="text-text-muted">You pay first</dt>
              <dd className="font-semibold text-text-primary">{naira(r.initialContribution)}</dd>
            </div>
          </dl>
          {r.status === 'expired' && (
            <Banner tone="warning">
              This request has expired. Ask the hospital to send a new one.
            </Banner>
          )}
          {r.status === 'already_claimed' && (
            <Banner tone="info">
              This request is already linked to an account. Sign in to continue.
            </Banner>
          )}
        </div>
      )}
      {r?.status !== 'expired' && (
        <>
          {r?.status !== 'already_claimed' && (
            <Link href="/health/start/phone" onClick={go} className={buttonClass('primary')}>
              Continue with my phone number
            </Link>
          )}
          <Link
            href="/health/sign-in"
            onClick={go}
            className={buttonClass(r?.status === 'already_claimed' ? 'primary' : 'outline')}
          >
            I already have an account
          </Link>
        </>
      )}
    </AuthShell>
  );
}
