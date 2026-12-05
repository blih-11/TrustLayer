'use client';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Badge,
  Banner,
  Button,
  DataTable,
  Field,
  Input,
  KeyRow,
  Modal,
  PageHeader,
  Panel,
  Select,
  Skeleton,
  Textarea,
} from '@trustlayer/ui-web';
import { adminApi, errorMessage } from '../../../lib/api';
import { ago, longDate, naira } from '../../../lib/format';
import { aq } from '../../../lib/hooks';
import { AdminShell } from '../../../lib/Shell';
import { repaymentStatus } from '../../../lib/status';

const insTone = {
  paid: 'success',
  due: 'warning',
  overdue: 'danger',
  upcoming: 'neutral',
} as const;

/** AD9-a Overdue account */
function Account() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const a = useQuery({ queryKey: aq.repayment(id), queryFn: () => adminApi.repayment(id) });
  const [channel, setChannel] = useState('Call');
  const [note, setNote] = useState('');
  const [arrOpen, setArrOpen] = useState(false);
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');
  const done = (x: Awaited<ReturnType<typeof adminApi.repayment>>) => {
    qc.setQueryData(aq.repayment(id), x);
    qc.invalidateQueries({ queryKey: aq.repayments });
    qc.invalidateQueries({ queryKey: aq.overview });
  };
  const contact = useMutation({
    mutationFn: () => adminApi.logContact(id, channel, note.trim()),
    onSuccess: (x) => (done(x), setNote('')),
  });
  const remind = useMutation({ mutationFn: () => adminApi.remind(id), onSuccess: done });
  const arrange = useMutation({
    mutationFn: () => adminApi.arrangement(id, date, reason.trim()),
    onSuccess: (x) => (done(x), setArrOpen(false)),
  });
  if (!a.data)
    return a.isError ? (
      <Banner tone="danger">{errorMessage(a.error)}</Banner>
    ) : (
      <Skeleton className="h-96 w-full" />
    );
  const x = a.data;
  return (
    <>
      <PageHeader
        title={x.reference}
        badge={
          <Badge tone={repaymentStatus[x.status].tone}>
            {x.status === 'overdue'
              ? `Overdue ${x.daysOverdue} days`
              : repaymentStatus[x.status].label}
          </Badge>
        }
        subtitle={`${x.patientRef} · ${x.hospital} · ${naira(x.outstanding)} outstanding`}
        actions={
          x.status === 'overdue' && (
            <>
              <Button variant="outline" loading={remind.isPending} onClick={() => remind.mutate()}>
                Send reminder
              </Button>
              <Button onClick={() => (arrange.reset(), setArrOpen(true))}>Agree arrangement</Button>
            </>
          )
        }
      />
      {remind.isSuccess && (
        <Banner tone="success">Reminder sent by SMS. It is logged on the account.</Banner>
      )}
      {x.arrangement && (
        <Banner
          tone="info"
          title={`Arrangement: next payment by ${longDate(x.arrangement.newDate)}`}
        >
          {x.arrangement.note}
        </Banner>
      )}
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-6">
          <Panel title="Instalments" flush>
            <DataTable
              caption="Instalments"
              rows={x.instalments}
              rowKey={(i) => String(i.n)}
              columns={[
                { key: 'n', label: '#', render: (i) => i.n },
                { key: 'd', label: 'Due', render: (i) => longDate(i.due) },
                { key: 'a', label: 'Amount', render: (i) => naira(i.amount) },
                {
                  key: 's',
                  label: 'Status',
                  render: (i) => (
                    <Badge tone={insTone[i.status]}>
                      {i.status[0]!.toUpperCase() + i.status.slice(1)}
                    </Badge>
                  ),
                },
              ]}
            />
          </Panel>
          <Panel title="Contact log">
            <form
              className="flex flex-wrap items-end gap-2 pb-4"
              onSubmit={(e) => {
                e.preventDefault();
                contact.mutate();
              }}
            >
              <Field label="Channel" htmlFor="ch">
                <Select
                  id="ch"
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                  className="w-auto!"
                >
                  {['Call', 'SMS', 'WhatsApp', 'Email', 'Hospital visit'].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </Select>
              </Field>
              <Field label="What happened" htmlFor="cnote" className="min-w-56 flex-1">
                <Input
                  id="cnote"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Promised to pay on Friday"
                />
              </Field>
              <Button
                type="submit"
                variant="outline"
                disabled={note.trim().length < 3}
                loading={contact.isPending}
              >
                Log contact
              </Button>
            </form>
            {contact.isError && <Banner tone="danger">{errorMessage(contact.error)}</Banner>}
            <ul className="flex flex-col gap-3 border-t border-border-subtle pt-4 text-sm">
              {x.contacts.length === 0 && <li className="text-text-muted">No contact yet.</li>}
              {x.contacts.map((c, i) => (
                <li key={i}>
                  <span className="font-medium">{`${c.channel} · ${c.by}`}</span>{' '}
                  <span className="text-xs text-text-muted">{ago(c.at)}</span>
                  <p className="text-text-secondary">{c.note}</p>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
        <Panel title="Account">
          <dl>
            <KeyRow label="Financed">{naira(x.financed)}</KeyRow>
            <KeyRow label="Outstanding">{naira(x.outstanding)}</KeyRow>
            <KeyRow label="Next due">{x.nextDue ? longDate(x.nextDue) : '—'}</KeyRow>
            <KeyRow label="Days overdue">{x.daysOverdue}</KeyRow>
          </dl>
          <p className="mt-3 text-xs text-text-muted">
            Be respectful and factual. Never contact the patient&apos;s employer or family about the
            debt.
          </p>
        </Panel>
      </div>
      <Modal
        open={arrOpen}
        title="Agree a payment arrangement"
        onClose={() => setArrOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setArrOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!date || reason.trim().length < 5}
              loading={arrange.isPending}
              onClick={() => arrange.mutate()}
            >
              Save arrangement
            </Button>
          </>
        }
      >
        {arrange.isError && <Banner tone="danger">{errorMessage(arrange.error)}</Banner>}
        <Field
          label="New payment date"
          htmlFor="date"
          hint="No late fees are added while the arrangement is kept"
        >
          <Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="What was agreed" htmlFor="why" hint="Recorded in the audit log">
          <Textarea id="why" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </Modal>
    </>
  );
}

export default function AccountPage() {
  return (
    <AdminShell area="repayments" title="Repayments" breadcrumb={['Repayments', 'Account']}>
      <Account />
    </AdminShell>
  );
}
