'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Banner,
  Button,
  Field,
  Input,
  Modal,
  PageHeader,
  Panel,
  ShareBars,
  Skeleton,
  StatGroup,
  Textarea,
} from '@trustlayer/ui-web';
import { adminApi, errorMessage } from '../../lib/api';
import { naira, nairaShort } from '../../lib/format';
import { aq, useCan } from '../../lib/hooks';
import { AdminShell } from '../../lib/Shell';

const num = (s: string) => Number(s.replace(/\D/g, '')) || 0;

/** AD10 Risk management · AD10-a risk limits */
function Risk() {
  const qc = useQueryClient();
  const canEdit = useCan('editLimits');
  const r = useQuery({ queryKey: aq.risk, queryFn: adminApi.risk });
  const [draft, setDraft] = useState<{ h: string; req: string; par: string } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [reason, setReason] = useState('');
  const save = useMutation({
    mutationFn: () =>
      adminApi.setLimits({
        maxPerHospital: num(draft!.h),
        maxPerRequest: num(draft!.req),
        parLimit: Number(draft!.par),
        reason: reason.trim(),
      }),
    onSuccess: (x) => (
      qc.setQueryData(aq.risk, x),
      qc.invalidateQueries({ queryKey: aq.overview }),
      setDraft(null),
      setConfirm(false),
      setReason('')
    ),
  });
  if (!r.data)
    return r.isError ? (
      <Banner tone="danger">{errorMessage(r.error)}</Banner>
    ) : (
      <Skeleton className="h-96 w-full" />
    );
  const x = r.data;
  const d = draft ?? {
    h: String(x.limits.maxPerHospital),
    req: String(x.limits.maxPerRequest),
    par: String(x.limits.parLimit),
  };
  const set = (k: keyof typeof d) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setDraft({ ...d, [k]: e.target.value });
  const invalid =
    num(d.req) > num(d.h)
      ? 'The per-request limit cannot be higher than the per-hospital limit.'
      : !num(d.h) || !num(d.req) || !(Number(d.par) > 0)
        ? 'Every limit must be above zero.'
        : null;
  return (
    <>
      <PageHeader
        title="Risk management"
        subtitle="Watch exposure and set the limits that protect capital."
      />
      {x.breaches.map((b) => (
        <Banner key={b} tone="danger" title="Limit breached">
          {b}
        </Banner>
      ))}
      {save.isSuccess && (
        <Banner tone="success">
          Limits saved. The change and your reason are in the audit log.
        </Banner>
      )}
      <StatGroup
        stats={[
          {
            label: 'Outstanding financing',
            value: nairaShort(x.outstanding),
            trend: `${x.activeAccounts} active accounts`,
          },
          {
            label: 'Overdue balances',
            value: nairaShort(x.overdue),
            trend: `${x.overdueAccounts} accounts`,
          },
          {
            label: 'Capital available',
            value: nairaShort(x.capitalAvailable),
            trend: 'For new financing',
          },
          {
            label: 'Portfolio at risk',
            value: `${x.par}%`,
            trend: `Limit ${x.limits.parLimit}%`,
            down: x.par > x.limits.parLimit,
          },
        ]}
      />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Panel title="Concentration by hospital">
          <ShareBars
            total={100}
            showPercent={false}
            items={x.byHospital.map((h) => ({
              label: h.label,
              value: h.share,
              display: `${h.share}%`,
              color: 'bg-brand-accent',
            }))}
          />
        </Panel>
        <Panel title="Concentration by patient segment">
          <ShareBars
            total={100}
            showPercent={false}
            items={x.bySegment.map((h) => ({
              label: h.label,
              value: h.share,
              display: `${h.share}%`,
              color: 'bg-status-information',
            }))}
          />
        </Panel>
      </div>
      <Panel title="Risk limits">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!invalid) setConfirm(true);
          }}
        >
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Max exposure per hospital (₦)" htmlFor="h">
              <Input
                id="h"
                inputMode="numeric"
                disabled={!canEdit}
                value={Number(num(d.h)).toLocaleString('en-NG')}
                onChange={set('h')}
              />
            </Field>
            <Field label="Max financing per request (₦)" htmlFor="req">
              <Input
                id="req"
                inputMode="numeric"
                disabled={!canEdit}
                value={Number(num(d.req)).toLocaleString('en-NG')}
                onChange={set('req')}
              />
            </Field>
            <Field label="Portfolio at risk limit (%)" htmlFor="par">
              <Input
                id="par"
                inputMode="decimal"
                disabled={!canEdit}
                value={d.par}
                onChange={set('par')}
              />
            </Field>
          </div>
          {draft && invalid && <p className="text-sm text-status-danger">{invalid}</p>}
          <div className="flex items-center gap-3">
            {canEdit && (
              <Button type="submit" disabled={!draft || !!invalid}>
                Save limits
              </Button>
            )}
            {draft && (
              <Button variant="ghost" onClick={() => setDraft(null)}>
                Discard
              </Button>
            )}
            <p className="text-xs text-text-muted">
              Limit changes are recorded in the audit log with the person who made them.
            </p>
          </div>
        </form>
      </Panel>
      <Modal
        open={confirm}
        title="Confirm new risk limits"
        onClose={() => setConfirm(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button
              disabled={reason.trim().length < 10}
              loading={save.isPending}
              onClick={() => save.mutate()}
            >
              Save limits
            </Button>
          </>
        }
      >
        <ul className="flex flex-col gap-1 text-sm">
          <li>{`Per hospital: ${naira(x.limits.maxPerHospital)} → ${naira(num(d.h))}`}</li>
          <li>{`Per request: ${naira(x.limits.maxPerRequest)} → ${naira(num(d.req))}`}</li>
          <li>{`Portfolio at risk: ${x.limits.parLimit}% → ${d.par}%`}</li>
        </ul>
        <p className="text-sm text-text-secondary">
          New limits apply to decisions from now on. Existing plans are not changed.
        </p>
        {save.isError && <Banner tone="danger">{errorMessage(save.error)}</Banner>}
        <Field label="Reason for the change" htmlFor="why" hint="At least 10 characters">
          <Textarea id="why" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </Modal>
    </>
  );
}

export default function RiskPage() {
  return (
    <AdminShell area="risk" title="Risk management" breadcrumb={['Risk management']}>
      <Risk />
    </AdminShell>
  );
}
