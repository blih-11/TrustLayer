import type {
  AdminApplication,
  AdminSettlement,
  RepaymentAccount,
  ReviewDocument,
  ReviewStatus,
} from '@trustlayer/types';
import type { Tone } from '@trustlayer/ui-web';

type S = { label: string; tone: Tone };
export const reviewStatus: Record<ReviewStatus, S> = {
  pending_review: { label: 'Pending review', tone: 'warning' },
  documents_requested: { label: 'Documents requested', tone: 'warning' },
  active: { label: 'Active', tone: 'success' },
  suspended: { label: 'Suspended', tone: 'danger' },
  rejected: { label: 'Rejected', tone: 'danger' },
};
export const docStatus: Record<ReviewDocument['status'], S> = {
  verified: { label: 'Verified', tone: 'success' },
  needs_check: { label: 'Needs check', tone: 'warning' },
  rejected: { label: 'Rejected', tone: 'danger' },
  requested: { label: 'Requested', tone: 'info' },
};
export const applicationStatus: Record<AdminApplication['status'], S> = {
  under_review: { label: 'Under review', tone: 'info' },
  escalated: { label: 'Escalated', tone: 'warning' },
  more_information: { label: 'Information requested', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  declined: { label: 'Declined', tone: 'danger' },
};
export const recommendation: Record<AdminApplication['ai']['recommendation'], S> = {
  approve: { label: 'Recommend approve', tone: 'success' },
  review: { label: 'Needs a closer look', tone: 'warning' },
  decline: { label: 'Recommend decline', tone: 'danger' },
};
export const settlementStatus: Record<AdminSettlement['status'], S> = {
  awaiting_approval: { label: 'Awaiting approval', tone: 'warning' },
  processing: { label: 'Processing', tone: 'info' },
  settled: { label: 'Settled', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  investigating: { label: 'Investigating', tone: 'warning' },
};
export const repaymentStatus: Record<RepaymentAccount['status'], S> = {
  current: { label: 'Current', tone: 'success' },
  overdue: { label: 'Overdue', tone: 'danger' },
  arrangement: { label: 'Arrangement', tone: 'info' },
  repaid: { label: 'Repaid', tone: 'neutral' },
};
