'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { PartyPopper } from 'lucide-react';
import { Badge, buttonClass } from '@trustlayer/ui-web';
import { api } from '../../../../../lib/user/api';
import { useIdentity, useRequireSession } from '../../../../../lib/user/auth';
import { AuthShell, Heading, StepBar } from '../../../../../lib/user/ui';

/** WO6 Create profile: ready */
export default function Ready() {
  const ok = useRequireSession('credit');
  const id = useIdentity(ok);
  const sources = useQuery({ queryKey: ['sources'], queryFn: api.data.sources, enabled: ok });
  const docs = useQuery({ queryKey: ['documents'], queryFn: api.documents.list, enabled: ok });
  const connected = (sources.data ?? []).filter((s) => s.status !== 'not_connected').length;
  const reading = (docs.data ?? []).length;
  const full = id.data?.access === 'full';
  return (
    <AuthShell product="credit">
      <StepBar step={5} of={5} label="Ready" />
      <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-accent-subtle text-brand-accent">
        <PartyPopper size={26} />
      </span>
      <Heading
        title="Your profile is ready"
        body={
          full
            ? 'Your identity is verified and your first data is being read.'
            : 'Your first data is being read. Verify your NIN and BVN to run an analysis and share with lenders.'
        }
      />
      <dl className="flex flex-col divide-y divide-border-subtle rounded-2xl border border-border-subtle bg-surface-primary">
        <Row
          label="Identity"
          value={
            <Badge tone={full ? 'success' : 'warning'}>{full ? 'Verified' : 'Basic access'}</Badge>
          }
        />
        <Row label="Accounts" value={`${connected} connected`} />
        <Row label="Documents" value={reading ? `${reading} being read` : 'None yet'} />
      </dl>
      <div className="flex flex-col gap-3">
        {!full && (
          <Link href="/credit/verify" className={buttonClass('primary')}>
            Verify my identity
          </Link>
        )}
        <Link href="/credit" className={buttonClass(full ? 'primary' : 'outline')}>
          Go to my dashboard
        </Link>
        <Link href="/credit/sign-up/data" className={buttonClass('ghost')}>
          Add more data
        </Link>
      </div>
    </AuthShell>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-5 py-4 text-sm">
      <dt className="text-text-secondary">{label}</dt>
      <dd className="font-semibold text-text-primary">{value}</dd>
    </div>
  );
}
