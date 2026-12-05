import type { ApplicationStatus, HospitalTransaction, Settlement } from '@trustlayer/types';
import type { Tone } from '@trustlayer/ui-web';

/** Hospital-facing words for each request status (status only, never assessment detail). */
export const requestStatus: Record<ApplicationStatus, { label: string; tone: Tone }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  submitted: { label: 'Submitted', tone: 'info' },
  awaiting_patient_consent: { label: 'Awaiting patient consent', tone: 'warning' },
  awaiting_assessment: { label: 'Assessing', tone: 'info' },
  under_review: { label: 'Under review', tone: 'info' },
  more_information: { label: 'Information required', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  declined: { label: 'Declined', tone: 'danger' },
  awaiting_agreement: { label: 'Awaiting agreement', tone: 'warning' },
  awaiting_deposit: { label: 'Awaiting deposit', tone: 'warning' },
  ready_for_settlement: { label: 'Ready for settlement', tone: 'info' },
  settlement_processing: { label: 'Settlement processing', tone: 'info' },
  settled: { label: 'Settled', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  disputed: { label: 'Settlement disputed', tone: 'danger' },
};

/** Request list tabs → the statuses each one covers. */
export const requestTabs = {
  all: null,
  draft: ['draft'],
  review: [
    'awaiting_patient_consent',
    'awaiting_assessment',
    'under_review',
    'more_information',
    'approved',
    'awaiting_agreement',
  ],
  deposit: ['awaiting_deposit'],
  settlement: ['ready_for_settlement', 'settlement_processing', 'disputed'],
  settled: ['settled'],
  closed: ['declined', 'cancelled'],
} satisfies Record<string, ApplicationStatus[] | null>;
export type RequestTab = keyof typeof requestTabs;
export const requestTabLabel: Record<RequestTab, string> = {
  all: 'All',
  draft: 'Draft',
  review: 'In progress',
  deposit: 'Awaiting deposit',
  settlement: 'Ready for settlement',
  settled: 'Settled',
  closed: 'Declined or cancelled',
};

export const needsPatient: ApplicationStatus[] = [
  'awaiting_patient_consent',
  'awaiting_agreement',
  'awaiting_deposit',
];

export const settlementStatus: Record<Settlement['status'], { label: string; tone: Tone }> = {
  pending: { label: 'Pending', tone: 'warning' },
  processing: { label: 'Processing', tone: 'info' },
  settled: { label: 'Settled', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  disputed: { label: 'Disputed', tone: 'danger' },
};

export const txStatus: Record<HospitalTransaction['status'], { label: string; tone: Tone }> = {
  settled: { label: 'Settled', tone: 'success' },
  confirmed: { label: 'Confirmed', tone: 'success' },
  processing: { label: 'Processing', tone: 'info' },
  pending: { label: 'Pending', tone: 'warning' },
  failed: { label: 'Failed', tone: 'danger' },
};
export const txType: Record<HospitalTransaction['type'], string> = {
  settlement: 'Settlement',
  deposit: 'Deposit',
  refund: 'Refund',
  adjustment: 'Adjustment',
};
