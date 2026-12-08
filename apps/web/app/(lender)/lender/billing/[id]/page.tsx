'use client';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Badge,
  Banner,
  Button,
  ButtonLink,
  DataTable,
  KeyRow,
  PageHeader,
  Panel,
  Skeleton,
} from '@trustlayer/ui-web';
import { download } from '../../../../../lib/download';
import { longDate, naira } from '../../../../../lib/format';
import { errorMessage, lenderApi } from '../../../../../lib/lender/api';
import { lq } from '../../../../../lib/lender/hooks';
import { LenderShell } from '../../../../../lib/lender/Shell';
import { invoiceStatus, invoiceText } from '../../../../../lib/lender/billing';

/** LD14 Invoice detail */
function InvoiceDetail() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const billing = useQuery({ queryKey: lq.billing, queryFn: lenderApi.billing });
  const pay = useMutation({
    mutationFn: () => lenderApi.payInvoice(id),
    onSuccess: (b) => qc.setQueryData(lq.billing, b),
  });
  if (billing.isPending) return <Skeleton className="h-96 w-full" />;
  const b = billing.data;
  const i = b?.invoices.find((x) => x.id === id);
  if (!b || !i)
    return (
      <Banner tone="danger" title="Invoice not found">
        {billing.error ? errorMessage(billing.error) : 'Check the link and try again.'}
      </Banner>
    );
  const subtotal = i.lines.reduce((s, l) => s + l.total, 0);
  return (
    <>
      <PageHeader
        title={i.number}
        badge={<Badge tone={invoiceStatus[i.status].tone}>{invoiceStatus[i.status].label}</Badge>}
        subtitle={`${i.period} · Issued ${longDate(i.issuedAt)}`}
        actions={
          <>
            <ButtonLink variant="outline" href="/lender/billing">
              Back to billing
            </ButtonLink>
            <Button
              variant="outline"
              onClick={() => download(`${i.number}.txt`, invoiceText(i, b.details.institution))}
            >
              Download
            </Button>
            {i.status !== 'paid' && (
              <Button loading={pay.isPending} onClick={() => pay.mutate()}>
                Pay now
              </Button>
            )}
          </>
        }
      />
      {pay.isError && <Banner tone="danger">{errorMessage(pay.error)}</Banner>}
      {i.status === 'failed' && b.paymentFailed?.invoiceId === i.id && (
        <Banner tone="danger" title="Payment failed">
          {b.paymentFailed.reason}
        </Banner>
      )}
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_360px]">
        <Panel title="Charges" flush>
          <DataTable
            caption="Invoice lines"
            rows={i.lines}
            rowKey={(l) => l.label}
            columns={[
              {
                key: 'l',
                label: 'Item',
                render: (l) => <span className="text-text-primary">{l.label}</span>,
              },
              { key: 'q', label: 'Qty', render: (l) => l.quantity },
              { key: 'u', label: 'Unit', render: (l) => naira(l.unit) },
              { key: 't', label: 'Total', render: (l) => naira(l.total) },
            ]}
          />
          <dl className="px-5 pb-4">
            <KeyRow label="Subtotal">{naira(subtotal)}</KeyRow>
            <KeyRow label="VAT (7.5%)">{naira(i.vat)}</KeyRow>
            <KeyRow label="Total">{naira(i.amount)}</KeyRow>
          </dl>
        </Panel>
        <Panel title="Invoice details">
          <dl>
            <KeyRow label="Billed to">{b.details.institution}</KeyRow>
            <KeyRow label="Billing email">{b.details.email}</KeyRow>
            <KeyRow label="Due">{longDate(i.dueAt)}</KeyRow>
            <KeyRow label="Payment method">{b.details.paymentMethod}</KeyRow>
          </dl>
        </Panel>
      </div>
    </>
  );
}

export default function InvoicePage() {
  return (
    <LenderShell
      area="billing"
      title="Billing and usage"
      breadcrumb={['Account', 'Billing and usage', 'Invoice']}
    >
      <InvoiceDetail />
    </LenderShell>
  );
}
