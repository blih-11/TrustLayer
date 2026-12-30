import { z } from 'zod';

// PROPOSED contracts for the Healthcare space (not yet in the API). Amounts are whole naira.

export const hospitalSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string(),
  city: z.string(),
  area: z.string(),
  address: z.string(),
  distanceKm: z.number().nullable(),
  services: z.array(z.string()),
  branches: z.array(z.object({ id: z.string(), name: z.string(), address: z.string() })),
  hours: z.string(),
});
export type Hospital = z.infer<typeof hospitalSchema>;

/** The 15 PRD statuses (10.4). Patients see friendlier labels; hospitals never see finances. */
export const applicationStatusSchema = z.enum([
  'draft',
  'submitted',
  'awaiting_patient_consent',
  'awaiting_assessment',
  'under_review',
  'more_information',
  'approved',
  'declined',
  'awaiting_deposit',
  'awaiting_agreement',
  'ready_for_settlement',
  'settlement_processing',
  'settled',
  'cancelled',
  'disputed',
]);
export type ApplicationStatus = z.infer<typeof applicationStatusSchema>;

export const instalmentSchema = z.object({
  n: z.number(),
  dueDate: z.string(),
  amount: z.number(),
  status: z.enum(['paid', 'due', 'overdue', 'upcoming']),
  paidAt: z.string().nullable(),
});
export type Instalment = z.infer<typeof instalmentSchema>;

export const offerSchema = z.object({
  totalBill: z.number(),
  contribution: z.number(),
  financed: z.number(),
  fee: z.number(),
  totalRepay: z.number(),
  months: z.number(),
  monthly: z.number(),
  frequency: z.literal('monthly'),
  firstDue: z.string(),
  expiresAt: z.string(),
  schedule: z.array(instalmentSchema),
  lateFee: z.string(),
  agreementVersion: z.string(),
});
export type Offer = z.infer<typeof offerSchema>;

export const paymentMethodKindSchema = z.enum(['card', 'transfer', 'bank', 'wallet']);
export type PaymentMethodKind = z.infer<typeof paymentMethodKindSchema>;

export const paymentSchema = z.object({
  id: z.string(),
  reference: z.string(),
  applicationId: z.string(),
  kind: z.enum(['deposit', 'instalment', 'early_repayment']),
  amount: z.number(),
  method: paymentMethodKindSchema,
  /** Only "confirmed" means the provider confirmed it (PRD 9.1 module 8). */
  status: z.enum(['processing', 'pending', 'confirmed', 'failed']),
  createdAt: z.string(),
  confirmedAt: z.string().nullable(),
  /** Hosted checkout to open while the payment is pending. */
  authorizationUrl: z.string().nullish(),
});
export type Payment = z.infer<typeof paymentSchema>;

/** GET /health/applications/:id */
export const applicationSchema = z.object({
  id: z.string(),
  reference: z.string(),
  hospital: z.object({ id: z.string(), name: z.string(), branch: z.string().nullable() }),
  treatmentCategory: z.string(),
  totalBill: z.number(),
  contribution: z.number(),
  financed: z.number(),
  status: applicationStatusSchema,
  statusNote: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  startedBy: z.enum(['hospital', 'patient']),
  consentGiven: z.boolean(),
  bankConnected: z.boolean(),
  /** The patient's TrustLayer Credit profile is linked to this request. Required before assessment. */
  profileLinked: z.boolean().default(false),
  offer: offerSchema.nullable(),
  agreementAcceptedAt: z.string().nullable(),
  deposit: paymentSchema.nullable(),
  settledAt: z.string().nullable(),
  plan: z
    .object({
      outstanding: z.number(),
      paid: z.number(),
      total: z.number(),
      instalments: z.array(instalmentSchema),
      earlyRepaymentAllowed: z.boolean(),
    })
    .nullable(),
});
export type Application = z.infer<typeof applicationSchema>;

export const payMethodSchema = z.object({
  id: z.string(),
  kind: z.enum(['bank', 'card', 'wallet']),
  label: z.string(),
  detail: z.string(),
  isDefault: z.boolean(),
  balance: z.number().nullable(),
});
export type PayMethod = z.infer<typeof payMethodSchema>;

export const supportRequestSchema = z.object({
  id: z.string(),
  reference: z.string(),
  subject: z.string(),
  status: z.enum(['open', 'replied', 'closed']),
  kind: z.enum(['question', 'payment_issue', 'assistance']),
  messages: z.array(
    z.object({ from: z.enum(['you', 'trustlayer']), text: z.string(), at: z.string() }),
  ),
  createdAt: z.string(),
});
export type SupportRequest = z.infer<typeof supportRequestSchema>;

export const healthNoticeSchema = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  createdAt: z.string(),
  unread: z.boolean(),
  applicationId: z.string().nullable(),
});
export type HealthNotice = z.infer<typeof healthNoticeSchema>;

/** Patient-facing words for each status. */
export const patientStatusLabel: Record<ApplicationStatus, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  awaiting_patient_consent: 'Needs your permission',
  awaiting_assessment: 'Assessing',
  under_review: 'Under review',
  more_information: 'More information needed',
  approved: 'Offer ready',
  declined: 'Declined',
  awaiting_deposit: 'Pay your contribution',
  awaiting_agreement: 'Sign the agreement',
  ready_for_settlement: 'Paying your hospital',
  settlement_processing: 'Paying your hospital',
  settled: 'Active',
  cancelled: 'Cancelled',
  disputed: 'Disputed',
};

/** PROPOSED: GET /health/requests/:reference (no sign-in) → what the hospital link shows (WH1). */
export const requestPreviewSchema = z.object({
  reference: z.string(),
  hospitalName: z.string(),
  treatmentTotal: z.number(),
  initialContribution: z.number(),
  status: z.enum(['ready_to_apply', 'already_claimed', 'expired']),
});
export type RequestPreview = z.infer<typeof requestPreviewSchema>;
