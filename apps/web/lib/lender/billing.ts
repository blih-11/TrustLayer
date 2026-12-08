import type { Invoice } from '@trustlayer/types';
import { longDate, naira } from '../format';

export const invoiceStatus = {
  paid: { label: 'Paid', tone: 'success' },
  due: { label: 'Due', tone: 'warning' },
  failed: { label: 'Payment failed', tone: 'danger' },
} as const;

export function invoiceText(i: Invoice, institution: string) {
  return [
    `TRUSTLAYER CREDIT · INVOICE ${i.number}`,
    `Billed to: ${institution}`,
    `Period: ${i.period} · Issued ${longDate(i.issuedAt)} · Due ${longDate(i.dueAt)}`,
    '',
    ...i.lines.map((l) => `${l.label}  x${l.quantity}  ${naira(l.total)}`),
    `VAT (7.5%)  ${naira(i.vat)}`,
    `Total  ${naira(i.amount)}`,
    '',
    'Sample invoice from the portal prototype.',
  ].join('\n');
}
