'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Badge,
  Banner,
  Button,
  DataTable,
  Field,
  Input,
  Modal,
  PageHeader,
  Panel,
  ShareBars,
  Skeleton,
  StatGroup,
} from '@trustlayer/ui-web';
import { download, toCsv } from '../../../../lib/download';
import { longDate, naira } from '../../../../lib/format';
import { errorMessage, lenderApi } from '../../../../lib/lender/api';
import { lq } from '../../../../lib/lender/hooks';
import { LenderShell } from '../../../../lib/lender/Shell';
import { invoiceStatus, invoiceText } from '../../../../lib/lender/billing';

/** LD10 Billing and usage · LD10-a payment failed */
function Billing() {
  const qc = useQueryClient();
  const router = useRouter();
  const billing = useQuery({ queryKey: lq.billing, queryFn: lenderApi.billing });
  const [edit, setEdit] = useState(false);
  const [email, setEmail] = useState('');
  const [card, setCard] = useState('');
  const pay = useMutation({
    mutationFn: lenderApi.payInvoice,
    onSuccess: (b) => qc.setQueryData(lq.billing, b),
  });
  const update = useMutation({
    mutationFn: () =>
      lenderApi.updateBilling({
        email: email.trim(),
        cardLast4: card.replace(/\D/g, '') || undefined,
      }),
    onSuccess: (b) => (qc.setQueryData(lq.billing, b), setEdit(false)),
  });
  const b = billing.data;
  return (
    <>
      <PageHeader
        title="Billing and usage"
        subtitle={b ? `${b.plan} · billed monthly in naira.` : ''}
        actions={
          <>
            <Button
              variant="outline"
              disabled={!b}
              onClick={() =>
                b &&
                download(
                  'invoices.csv',
                  toCsv([
                    ['Invoice', 'Period', 'Amount (NGN)', 'Status'],
                    ...b.invoices.map((i) => [i.number, i.period, i.amount, i.status]),
                  ]),
                  'text/csv',
                )
              }
            >
              Export
            </Button>
            <Button
              variant="outline"
              disabled={!b}
              onClick={() =>
                b && (setEmail(b.details.email), setCard(''), update.reset(), setEdit(true))
              }
            >
              Update billing details
            </Button>
          </>
        }
      />
      {billing.isError && <Banner tone="danger">{errorMessage(billing.error)}</Banner>}
      {!b ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <>
          {b.paymentFailed && (
            <Banner
              tone="danger"
              title={`Payment failed for ${b.invoices.find((i) => i.id === b.paymentFailed!.invoiceId)?.number}`}
              action={
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => (setEmail(b.details.email), setCard(''), setEdit(true))}
                  >
                    Update card
                  </Button>
                  <Button
                    size="sm"
                    loading={pay.isPending}
                    onClick={() => pay.mutate(b.paymentFailed!.invoiceId)}
                  >
                    Retry payment
                  </Button>
                </div>
              }
            >
              {`${b.paymentFailed.reason} Assessments keep running for 14 days while you fix it.`}
            </Banner>
          )}
          {pay.isError && <Banner tone="danger">{errorMessage(pay.error)}</Banner>}
          {pay.isSuccess && !b.paymentFailed && (
            <Banner tone="success">Payment received. Thank you.</Banner>
          )}
          <StatGroup
            stats={[
              { label: 'Current plan', value: b.plan, trend: `Renews ${longDate(b.renewsAt)}` },
              {
                label: 'Assessments used',
                value: `${b.used.toLocaleString('en-NG')} / ${b.allowance.toLocaleString('en-NG')}`,
                trend: `${Math.round((b.used / b.allowance) * 100)}% of monthly allowance`,
              },
              {
                label: 'Additional charges',
                value: naira(b.additionalCharges),
                trend: b.additionalNote,
              },
              {
                label: 'Next invoice',
                value: naira(b.nextInvoice),
                trend: `Due ${longDate(b.nextInvoiceDue)}`,
              },
            ]}
          />
          <div className="grid items-start gap-6 xl:grid-cols-[1fr_360px]">
            <Panel title="Invoices" flush>
              <DataTable
                caption="Invoices"
                rows={b.invoices}
                rowKey={(i) => i.id}
                onRowClick={(i) => router.push(`/lender/billing/${i.id}`)}
                columns={[
                  {
                    key: 'n',
                    label: 'Invoice',
                    render: (i) => (
                      <Link
                        href={`/lender/billing/${i.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-medium text-text-primary hover:text-brand-accent"
                      >
                        {i.number}
                      </Link>
                    ),
                  },
                  { key: 'p', label: 'Period', render: (i) => i.period },
                  { key: 'a', label: 'Amount', render: (i) => naira(i.amount) },
                  {
                    key: 's',
                    label: 'Status',
                    render: (i) => (
                      <Badge tone={invoiceStatus[i.status].tone}>
                        {invoiceStatus[i.status].label}
                      </Badge>
                    ),
                  },
                  {
                    key: 'd',
                    label: 'Download',
                    render: (i) => (
                      <button
                        type="button"
                        className="font-medium text-brand-accent hover:underline"
                        onClick={(e) => (
                          e.stopPropagation(),
                          download(`${i.number}.txt`, invoiceText(i, b.details.institution))
                        )}
                      >
                        Download
                      </button>
                    ),
                  },
                ]}
              />
            </Panel>
            <div className="flex flex-col gap-4">
              <Panel title="Billing details">
                <dl className="flex flex-col gap-3 text-sm">
                  {[
                    ['Institution', b.details.institution],
                    ['Billing email', b.details.email],
                    ['Payment method', b.details.paymentMethod],
                    ['Invoice currency', b.details.currency],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-xs text-text-muted">{k}</dt>
                      <dd className="font-medium">{v}</dd>
                    </div>
                  ))}
                </dl>
              </Panel>
              <Panel title="Usage cost this month">
                <ShareBars
                  showPercent={false}
                  total={b.usageCost.reduce((s, x) => s + x.amount, 0)}
                  items={b.usageCost.map((u, i) => ({
                    label: u.label,
                    value: u.amount,
                    display: naira(u.amount),
                    color: i ? 'bg-status-information' : 'bg-brand-accent',
                  }))}
                />
              </Panel>
            </div>
          </div>
        </>
      )}
      <Modal
        open={edit}
        title="Update billing details"
        onClose={() => setEdit(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setEdit(false)}>
              Cancel
            </Button>
            <Button loading={update.isPending} onClick={() => update.mutate()}>
              Save
            </Button>
          </>
        }
      >
        {update.isError && <Banner tone="danger">{errorMessage(update.error)}</Banner>}
        <Field label="Billing email" htmlFor="bemail" hint="Invoices and payment notices go here">
          <Input
            id="bemail"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field
          label="New card number (optional)"
          htmlFor="card"
          hint="In the live product, card entry happens on the payment provider's secure form"
        >
          <Input
            id="card"
            inputMode="numeric"
            autoComplete="cc-number"
            placeholder="Leave blank to keep the current card"
            value={card}
            onChange={(e) => setCard(e.target.value)}
          />
        </Field>
      </Modal>
    </>
  );
}

export default function BillingPage() {
  return (
    <LenderShell
      area="billing"
      title="Billing and usage"
      breadcrumb={['Account', 'Billing and usage']}
    >
      <Billing />
    </LenderShell>
  );
}
