'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { ConsentPurpose } from '@trustlayer/types';
import { Badge, Banner, Button, cn } from '@trustlayer/ui-web';
import { api, errorMessage } from '../../../../../lib/user/api';
import { useRequireSession } from '../../../../../lib/user/auth';
import { AuthShell, Heading, StepBar } from '../../../../../lib/user/ui';

const ITEMS: Array<[ConsentPurpose, string, string]> = [
  ['identity', 'Identity details', 'To verify who you are.'],
  ['bank_transactions', 'Bank transactions', 'Read-only. Used for your summary and analysis.'],
  [
    'documents',
    'Invoices and receipts',
    'Documents you upload. The AI reads the amounts and dates.',
  ],
  ['credit_bureau', 'Credit bureau data', 'Optional. Adds existing loans to your analysis.'],
];

/** WO4 Create profile: permissions */
export default function Permissions() {
  const router = useRouter();
  const ok = useRequireSession('credit');
  const consents = useQuery({ queryKey: ['consents'], queryFn: api.consents.list, enabled: ok });
  const [choice, setChoice] = useState<Partial<Record<ConsentPurpose, boolean>>>({
    bank_transactions: true,
    documents: true,
  });
  const granted = (p: ConsentPurpose) =>
    p === 'identity' ||
    (choice[p] ?? consents.data?.find((c) => c.purpose === p)?.granted ?? false);
  const save = useMutation({
    mutationFn: async () => {
      for (const [p] of ITEMS) if (p !== 'identity') await api.consents.update(p, granted(p));
    },
    onSuccess: () => router.push('/credit/sign-up/data'),
  });

  return (
    <AuthShell product="credit">
      <StepBar step={3} of={5} label="Choose what you share" />
      <Heading
        title="Choose what you share"
        body="Nothing is shared with anyone unless you say so. You can change this at any time."
      />
      <ul className="flex flex-col divide-y divide-border-subtle rounded-2xl border border-border-subtle bg-surface-primary">
        {ITEMS.map(([p, title, body]) => {
          const on = granted(p);
          const required = p === 'identity';
          return (
            <li key={p} className="flex items-center gap-4 px-5 py-4">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-text-primary">{title}</span>
                <span className="block text-xs text-text-muted">{body}</span>
              </span>
              {required ? (
                <Badge tone="neutral">Required</Badge>
              ) : (
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={title}
                  onClick={() => setChoice({ ...choice, [p]: !on })}
                  className={cn(
                    'relative h-6 w-11 shrink-0 rounded-full transition',
                    on ? 'bg-brand-accent' : 'bg-border-default',
                  )}
                >
                  <span
                    className={cn(
                      'absolute top-0.5 size-5 rounded-full bg-white shadow transition-all',
                      on ? 'left-[22px]' : 'left-0.5',
                    )}
                  />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {save.isError && <Banner tone="danger">{errorMessage(save.error)}</Banner>}
      <Button loading={save.isPending} onClick={() => save.mutate()}>
        Continue
      </Button>
    </AuthShell>
  );
}
