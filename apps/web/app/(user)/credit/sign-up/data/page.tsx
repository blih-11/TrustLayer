'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ChevronRight, Landmark, Smartphone, Upload } from 'lucide-react';
import { Badge, Banner, Button } from '@trustlayer/ui-web';
import { api, errorMessage } from '../../../../../lib/user/api';
import { useRequireSession } from '../../../../../lib/user/auth';
import { AuthShell, Heading, StepBar, TextLink } from '../../../../../lib/user/ui';

/** WO5 Create profile: add data */
export default function AddData() {
  const router = useRouter();
  const ok = useRequireSession('credit');
  const [picking, setPicking] = useState(false);
  const providers = useQuery({
    queryKey: ['providers'],
    queryFn: api.data.providers,
    enabled: ok && picking,
  });
  const connect = useMutation({
    mutationFn: (id: string) => api.data.connect(id),
    onSuccess: () => router.push('/credit/sign-up/ready'),
  });
  const upload = useMutation({
    mutationFn: (files: File[]) =>
      api.documents.upload(
        files.map((f) => ({
          name: f.name,
          type: /statement/i.test(f.name)
            ? 'bank_statement'
            : /receipt/i.test(f.name)
              ? 'receipt'
              : 'invoice',
          sizeKb: Math.max(1, Math.round(f.size / 1024)),
        })),
      ),
    onSuccess: () => router.push('/credit/sign-up/ready'),
  });
  const err = connect.error ?? upload.error;

  return (
    <AuthShell product="credit" back={picking ? () => setPicking(false) : undefined}>
      <StepBar step={4} of={5} label="Add your data" />
      <Heading
        title={picking ? 'Choose your bank' : 'Add your first data'}
        body={
          picking
            ? 'Read-only access. We never move money, and you can disconnect at any time.'
            : 'Connect an account or upload invoices and receipts. You can add more later.'
        }
      />
      {err && <Banner tone="danger">{errorMessage(err)}</Banner>}
      {picking ? (
        <ul className="flex flex-col divide-y divide-border-subtle rounded-2xl border border-border-subtle bg-surface-primary">
          {(providers.data ?? []).map((p) => (
            <li key={p.id}>
              <button
                type="button"
                disabled={connect.isPending}
                onClick={() => connect.mutate(p.id)}
                className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-background-primary disabled:opacity-60"
              >
                <span className="flex size-10 items-center justify-center rounded-xl bg-brand-accent-subtle text-brand-accent">
                  {p.kind === 'bank' ? <Landmark size={18} /> : <Smartphone size={18} />}
                </span>
                <span className="flex-1 text-sm font-semibold text-text-primary">{p.name}</span>
                {connect.isPending && connect.variables === p.id ? (
                  <span className="text-xs text-text-muted">Connecting…</span>
                ) : (
                  <ChevronRight size={16} className="text-text-muted" />
                )}
              </button>
            </li>
          ))}
          {providers.isPending && (
            <li className="px-5 py-4 text-sm text-text-muted">Loading banks…</li>
          )}
        </ul>
      ) : (
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => setPicking(true)}
            className="flex items-center gap-4 rounded-2xl border border-border-subtle bg-surface-primary p-5 text-left hover:border-brand-accent"
          >
            <span className="flex size-11 items-center justify-center rounded-xl bg-brand-accent-subtle text-brand-accent">
              <Landmark size={20} />
            </span>
            <span className="flex-1">
              <span className="block font-semibold text-text-primary">Connect an account</span>
              <span className="block text-sm text-text-muted">
                Bank or mobile money. Read-only.
              </span>
            </span>
            <Badge tone="success">Live data</Badge>
          </button>
          <label className="flex cursor-pointer items-center gap-4 rounded-2xl border border-border-subtle bg-surface-primary p-5 hover:border-brand-accent">
            <span className="flex size-11 items-center justify-center rounded-xl bg-brand-accent-subtle text-brand-accent">
              <Upload size={20} />
            </span>
            <span className="flex-1">
              <span className="block font-semibold text-text-primary">
                {upload.isPending ? 'Uploading…' : 'Upload invoices and receipts'}
              </span>
              <span className="block text-sm text-text-muted">
                Photos or PDFs. The AI reads them.
              </span>
            </span>
            <Badge tone="info">Read by AI</Badge>
            <input
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg"
              className="sr-only"
              onChange={(e) => {
                const files = [...(e.target.files ?? [])].filter((f) => f.size <= 10 * 1024 * 1024);
                if (files.length) upload.mutate(files);
              }}
            />
          </label>
          <TextLink href="/credit/sign-up/ready">Skip for now</TextLink>
        </div>
      )}
      {picking && (
        <Button variant="ghost" onClick={() => setPicking(false)}>
          Back
        </Button>
      )}
    </AuthShell>
  );
}
