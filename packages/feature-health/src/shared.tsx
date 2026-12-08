import { View } from 'react-native';
import type { ApplicationStatus, Instalment, Payment } from '@trustlayer/types';
import { patientStatusLabel } from '@trustlayer/types';
import { naira, shortDate } from '@trustlayer/mobile-core';
import { Bullet, ListGroup, Pill, Row, Text, type Tone } from '@trustlayer/ui-native';

export const statusTone: Record<ApplicationStatus, Tone> = {
  draft: 'neutral',
  submitted: 'info',
  awaiting_patient_consent: 'warning',
  awaiting_assessment: 'info',
  under_review: 'info',
  more_information: 'warning',
  approved: 'success',
  declined: 'danger',
  awaiting_deposit: 'warning',
  awaiting_agreement: 'warning',
  ready_for_settlement: 'info',
  settlement_processing: 'info',
  settled: 'success',
  cancelled: 'neutral',
  disputed: 'danger',
};

export function StatusPill({ status }: { status: ApplicationStatus }) {
  return <Pill label={patientStatusLabel[status]} tone={statusTone[status]} />;
}

const insTone: Record<Instalment['status'], Tone> = {
  paid: 'success',
  due: 'warning',
  overdue: 'danger',
  upcoming: 'neutral',
};
const insLabel: Record<Instalment['status'], string> = {
  paid: 'Paid',
  due: 'Due',
  overdue: 'Overdue',
  upcoming: 'Upcoming',
};

/** Repayment schedule rows. */
export function Schedule({
  items,
  title = 'Repayment schedule',
}: {
  items: Instalment[];
  title?: string;
}) {
  return (
    <ListGroup title={title}>
      {items.map((i) => (
        <Row
          key={i.n}
          title={`${naira(i.amount)} · Instalment ${i.n}`}
          detail={i.paidAt ? `Paid ${shortDate(i.paidAt)}` : `Due ${shortDate(i.dueDate)}`}
          right={<Pill label={insLabel[i.status]} tone={insTone[i.status]} />}
          chevron={false}
        />
      ))}
    </ListGroup>
  );
}

export const paymentKindLabel: Record<Payment['kind'], string> = {
  deposit: 'Contribution',
  instalment: 'Instalment',
  early_repayment: 'Early repayment',
};
export const methodLabel: Record<Payment['method'], string> = {
  card: 'Card',
  transfer: 'Bank transfer',
  bank: 'Linked bank',
  wallet: 'Wallet',
};
export const paymentTone: Record<Payment['status'], Tone> = {
  processing: 'info',
  pending: 'warning',
  confirmed: 'success',
  failed: 'danger',
};
export const paymentStatusLabel: Record<Payment['status'], string> = {
  processing: 'Processing',
  pending: 'Waiting for transfer',
  confirmed: 'Confirmed',
  failed: 'Failed',
};

export function Points({ items, tone }: { items: string[]; tone?: Tone }) {
  return (
    <View style={{ gap: 10 }}>
      {items.map((s) => (
        <Bullet key={s} tone={tone}>
          {s}
        </Bullet>
      ))}
    </View>
  );
}

export function Amount({ label, value, big }: { label: string; value: number; big?: boolean }) {
  return (
    <View style={{ gap: 2 }}>
      <Text variant="small" color="textMuted">
        {label}
      </Text>
      <Text variant={big ? 'heading1' : 'heading3'}>{naira(value)}</Text>
    </View>
  );
}
