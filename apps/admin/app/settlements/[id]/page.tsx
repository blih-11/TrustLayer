'use client';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, X } from 'lucide-react';
import {
  Badge,
  Banner,
  Button,
  Field,
  Input,
  KeyRow,
  PageHeader,
  Panel,
  Skeleton,
} from '@trustlayer/ui-web';
import { adminApi, errorMessage } from '../../../lib/api';
import { ago, longDate, naira } from '../../../lib/format';
import { aq, useCan } from '../../../lib/hooks';
import { AdminShell } from '../../../lib/Shell';
import { settlementStatus } from '../../../lib/status';

/** AD8-a Settlement investigation (and approval for settlements awaiting it) */
function Settlement() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const canApprove = useCan('approveSettlement');
  const s = useQuery({
    queryKey: aq.settlement(id),
    queryFn: () => adminApi.settlement(id),
    refetchInterval: (q) => (q.state.data?.status === 'processing' ? 2500 : false),
  });
  const [note, setNote] = useState('');
  const done = (x: Awaited<ReturnType<typeof adminApi.settlement>>) => {
    qc.setQueryData(aq.settlement(id), x);
    qc.invalidateQueries({ queryKey: aq.settlements });
    qc.invalidateQueries({ queryKey: aq.overview });
  };
  const act = useMutation({
    mutationFn: (a: 'start' | 'note' | 'retry' | 'verify_account') =>
      adminApi.investigate(id, a, a === 'note' ? note.trim() : undefined),
    onSuccess: (x, a) => (done(x), a === 'note' && setNote('')),
  });
  const approve = useMutation({
    mutationFn: () => adminApi.approveSettlement(id),
    onSuccess: done,
  });
  if (!s.data)
    return s.isError ? (
      <Banner tone="danger">{errorMessage(s.error)}</Banner>
    ) : (
      <Skeleton className="h-96 w-full" />
    );
  const x = s.data;
  const failing = ['failed', 'investigating'].includes(x.status);
  const met = Object.values(x.conditions).every(Boolean);
  return (
    <>
      <PageHeader
        title={x.txRef}
        badge={
          <Badge tone={settlementStatus[x.status].tone}>{settlementStatus[x.status].label}</Badge>
        }
        subtitle={`${x.requestRef} · ${x.hospital} · ${naira(x.amount)}`}
        actions={
          <>
            {x.status === 'failed' && (
              <Button
                variant="outline"
                loading={act.isPending && act.variables === 'start'}
                onClick={() => act.mutate('start')}
              >
                Start investigation
              </Button>
            )}
            {failing && (
              <Button
                loading={act.isPending && act.variables === 'retry'}
                disabled={!x.conditions.accountVerified}
                onClick={() => act.mutate('retry')}
              >
                Retry settlement
              </Button>
            )}
            {x.status === 'awaiting_approval' && canApprove && (
              <Button disabled={!met} loading={approve.isPending} onClick={() => approve.mutate()}>
                Approve settlement
              </Button>
            )}
          </>
        }
      />
      {(act.isError || approve.isError) && (
        <Banner tone="danger">{errorMessage(act.error ?? approve.error)}</Banner>
      )}
      {x.failureReason && (
        <Banner
          tone="danger"
          title="Bank rejected the transfer"
        >{`${x.failureReason}. Confirm the account name with the hospital, then retry.`}</Banner>
      )}
      {x.status === 'awaiting_approval' && !canApprove && (
        <Banner tone="info">Approval needs the risk and finance role.</Banner>
      )}
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_360px]">
        <Panel title="Timeline">
          <ol className="flex flex-col gap-4">
            {x.events.map((e, i) => (
              <li key={i} className="flex gap-3 text-sm">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-accent" aria-hidden />
                <span>
                  {e.text}
                  <span className="block text-xs text-text-muted">{`${longDate(e.at)} · ${ago(e.at)}`}</span>
                </span>
              </li>
            ))}
          </ol>
          {failing && (
            <form
              className="mt-5 flex items-end gap-2 border-t border-border-subtle pt-5"
              onSubmit={(e) => {
                e.preventDefault();
                act.mutate('note');
              }}
            >
              <Field label="Add a note" htmlFor="note" className="flex-1">
                <Input
                  id="note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Called hospital finance; awaiting new account letter"
                />
              </Field>
              <Button type="submit" variant="outline" disabled={note.trim().length < 5}>
                Add
              </Button>
            </form>
          )}
        </Panel>
        <Panel title="Conditions">
          <ul className="flex flex-col gap-3 text-sm">
            {[
              ['Patient deposit confirmed', x.conditions.depositConfirmed],
              ['Patient agreement signed', x.conditions.agreementSigned],
              ['Hospital account verified', x.conditions.accountVerified],
            ].map(([label, ok]) => (
              <li key={label as string} className="flex items-center gap-2">
                {ok ? (
                  <Check size={16} className="text-status-success" />
                ) : (
                  <X size={16} className="text-status-danger" />
                )}
                {label}
                <span className="sr-only">{ok ? ' (met)' : ' (not met)'}</span>
              </li>
            ))}
          </ul>
          {failing && !x.conditions.accountVerified && (
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => act.mutate('verify_account')}
            >
              Confirm account with hospital
            </Button>
          )}
          <dl className="mt-4">
            <KeyRow label="Approved by">{x.approvedBy ?? '—'}</KeyRow>
            <KeyRow label="Settled">{x.settledAt ? longDate(x.settledAt) : '—'}</KeyRow>
          </dl>
        </Panel>
      </div>
    </>
  );
}

export default function SettlementPage() {
  return (
    <AdminShell
      area="settlements"
      title="Settlements"
      breadcrumb={['Settlements', 'Investigation']}
    >
      <Settlement />
    </AdminShell>
  );
}
