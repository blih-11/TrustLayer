import type { AssessmentStatus } from '@trustlayer/types';
import type { Tone } from '@trustlayer/ui-web';

export const assessmentStatus: Record<
  AssessmentStatus,
  { label: string; tone: Tone; bar: string }
> = {
  completed: { label: 'Completed', tone: 'success', bar: 'bg-status-success' },
  in_progress: { label: 'In progress', tone: 'info', bar: 'bg-status-information' },
  awaiting_consent: { label: 'Awaiting consent', tone: 'warning', bar: 'bg-status-warning' },
  declined: { label: 'Declined', tone: 'danger', bar: 'bg-status-danger' },
  expired: { label: 'Expired', tone: 'neutral', bar: 'bg-text-muted' },
  closed: { label: 'Closed', tone: 'neutral', bar: 'bg-text-disabled' },
};

export const purposes = [
  'Personal loan',
  'Working capital',
  'Salary advance',
  'Asset finance',
  'Mortgage',
  'Credit card',
];

/** The next thing a lender can do with an assessment, as shown in the list. */
export function actionFor(status: AssessmentStatus): {
  label: string;
  to: 'report' | 'detail';
  act?: 'resend' | 'again';
} {
  if (status === 'completed') return { label: 'View report', to: 'report' };
  if (status === 'awaiting_consent') return { label: 'Resend', to: 'detail', act: 'resend' };
  if (status === 'declined' || status === 'expired')
    return { label: 'Request again', to: 'detail', act: 'again' };
  return { label: 'View', to: 'detail' };
}
