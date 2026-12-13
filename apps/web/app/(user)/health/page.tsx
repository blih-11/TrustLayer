'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Hospital, Wallet } from 'lucide-react';
import { Badge, buttonClass } from '@trustlayer/ui-web';
import { api } from '../../../lib/user/api';
import { useIdentity, useRequireSession } from '../../../lib/user/auth';
import { AppShell, LockedCard, VerifyBanner } from '../../../lib/user/AppShell';

const naira = (n: number) => `₦${n.toLocaleString('en-NG')}`;

/** WHV9 Healthcare dashboard */
export default function HealthHome() {
  const ok = useRequireSession('health');
  const id = useIdentity(ok);
  const full = id.data?.access === 'full';
  const profile = useQuery({ queryKey: ['profile'], queryFn: api.me.getProfile, enabled: ok });
  const apps = useQuery({
    queryKey: ['applications'],
    queryFn: api.health.applications,
    enabled: ok,
  });
  const list = apps.data ?? [];
  return (
    <AppShell product="health" title="Dashboard" crumb="Overview">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-text-primary">
          Welcome{profile.data?.firstName ? `, ${profile.data.firstName}` : ''}
        </h1>
        <p className="text-text-secondary">
          Requests from your hospital and your financing, in one place.
        </p>
      </div>
      <VerifyBanner
        product="health"
        text="Verify your NIN and BVN to apply for financing and accept offers."
      />
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold tracking-wide text-text-muted">
          REQUESTS SENT TO YOU
        </h2>
        {apps.isPending && <p className="text-sm text-text-muted">Loading…</p>}
        {!apps.isPending && list.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border-default p-6 text-sm text-text-secondary">
            No requests yet. When a hospital sends you a link or QR code, it shows up here.
          </div>
        )}
        {list.map((a) => (
          <div
            key={a.id}
            className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-primary p-5 sm:flex-row sm:items-center"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-accent-subtle text-brand-accent">
              <Hospital size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold tracking-wider text-text-muted">
                FROM {a.hospital.name.toUpperCase()}
              </p>
              <p className="font-semibold text-text-primary">
                {naira(a.totalBill)} · {a.treatmentCategory}
              </p>
              <p className="text-xs text-text-muted">
                Reference {a.reference} · You pay first {naira(a.contribution)}
              </p>
            </div>
            <Badge tone={full ? 'info' : 'warning'}>
              {full ? a.status.replace(/_/g, ' ') : 'Needs verification'}
            </Badge>
            <Link
              href={full ? '/get-the-app' : '/health/verify'}
              className={buttonClass('primary')}
            >
              {full
                ? 'Continue in the app'
                : `Verify to apply ${naira(a.totalBill - a.contribution)}`}
            </Link>
          </div>
        ))}
      </section>
      <div className="grid gap-4 md:grid-cols-2">
        <LockedCard
          product="health"
          icon={Wallet}
          title="My financing"
          body="Offers, repayments and receipts for each request."
          href="/health/financing"
          action="View financing"
        />
        <div className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-primary p-5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-brand-accent-subtle text-brand-accent">
            <Hospital size={18} />
          </span>
          <div>
            <p className="font-semibold text-text-primary">Participating hospitals</p>
            <p className="mt-1 text-sm text-text-secondary">
              See which hospitals near you offer TrustLayer financing.
            </p>
          </div>
          <Link
            href="/health/hospitals"
            className={`${buttonClass('secondary', 'sm')} mt-auto self-start`}
          >
            Browse hospitals
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
