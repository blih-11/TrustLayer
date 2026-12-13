'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ChartColumn, Fingerprint, Plus, Share2 } from 'lucide-react';
import { buttonClass } from '@trustlayer/ui-web';
import { api } from '../../../lib/user/api';
import { useRequireSession } from '../../../lib/user/auth';
import { AppShell, LockedCard, VerifyBanner } from '../../../lib/user/AppShell';

const naira = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`;

/** WV9 Credit dashboard (basic and full access) */
export default function CreditHome() {
  const ok = useRequireSession('credit');
  const profile = useQuery({ queryKey: ['profile'], queryFn: api.me.getProfile, enabled: ok });
  const summary = useQuery({
    queryKey: ['summary', '1M'],
    queryFn: () => api.summary('1M'),
    enabled: ok,
  });
  const docs = useQuery({ queryKey: ['documents'], queryFn: api.documents.list, enabled: ok });
  const sources = useQuery({ queryKey: ['sources'], queryFn: api.data.sources, enabled: ok });
  const connected = (sources.data ?? []).filter((s) => s.status !== 'not_connected').length;
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <AppShell product="credit" title="Dashboard" crumb="Overview">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-text-primary">
          {greet}
          {profile.data?.firstName ? `, ${profile.data.firstName}` : ''}
        </h1>
        <p className="text-text-secondary">
          Here is your money this month, from the data you chose to share.
        </p>
      </div>
      <VerifyBanner
        product="credit"
        text="Verify your NIN and BVN to run an analysis, build your financial identity and share with a lender."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          label="Money in"
          value={summary.data ? naira(summary.data.moneyIn) : '—'}
          note={summary.data?.monthLabel}
        />
        <Stat
          label="Money out"
          value={summary.data ? naira(summary.data.moneyOut) : '—'}
          note={summary.data?.monthLabel}
        />
        <Stat
          label="Documents read"
          value={String(
            (docs.data ?? []).filter((d) => d.status === 'added' || d.status === 'needs_check')
              .length,
          )}
          note={`${connected} account${connected === 1 ? '' : 's'} connected`}
        />
      </div>
      {connected === 0 && (docs.data ?? []).length === 0 && (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-border-default p-6 sm:flex-row sm:items-center">
          <p className="flex-1 text-sm text-text-secondary">
            No data yet. Connect an account or upload invoices and receipts to see your money here.
          </p>
          <Link href="/credit/sign-up/data" className={buttonClass('primary')}>
            <Plus size={16} /> Add data
          </Link>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-3">
        <LockedCard
          product="credit"
          icon={ChartColumn}
          title="Analysis"
          body="An AI reading of your income, spending and stability, with evidence."
          href="/credit/analysis"
          action="Run an analysis"
        />
        <LockedCard
          product="credit"
          icon={Fingerprint}
          title="Financial identity"
          body="The verified profile lenders see when you share it."
          href="/credit/identity"
          action="View identity"
        />
        <LockedCard
          product="credit"
          icon={Share2}
          title="Share with a lender"
          body="Share a time-limited view. You can stop sharing at any time."
          href="/get-the-app"
          action="Share"
        />
      </div>
    </AppShell>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl border border-border-subtle bg-surface-primary p-5">
      <p className="text-sm text-text-secondary">{label}</p>
      <p className="mt-2 text-2xl font-bold text-text-primary">{value}</p>
      {note && <p className="mt-1 text-xs text-text-muted">{note}</p>}
    </div>
  );
}
