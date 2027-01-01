import { z } from 'zod';
import { applicationStatusSchema } from './health';

// PROPOSED contracts for the hospital portal (not yet in the API). Amounts are whole naira.
// Hospitals see request status and billing only, never a patient's financial assessment.

export const hospitalRoleSchema = z.enum([
  'administrator',
  'finance_officer',
  'front_desk',
  'medical_staff',
]);
export type HospitalRole = z.infer<typeof hospitalRoleSchema>;

export const hospitalRoleLabel: Record<HospitalRole, string> = {
  administrator: 'Administrator',
  finance_officer: 'Finance officer',
  front_desk: 'Front desk',
  medical_staff: 'Medical staff',
};

export const branchSchema = z.object({ id: z.string(), name: z.string(), address: z.string() });
export type Branch = z.infer<typeof branchSchema>;

export const hospitalStaffSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: hospitalRoleSchema,
  /** null = all branches */
  branchId: z.string().nullable(),
  status: z.enum(['active', 'invited', 'disabled']),
});
export type HospitalStaff = z.infer<typeof hospitalStaffSchema>;

export const hospitalOrgSchema = z.object({
  id: z.string(),
  name: z.string(),
  registeredName: z.string(),
  category: z.string(),
  registrationNumber: z.string(),
  address: z.string(),
  phone: z.string(),
  email: z.string(),
  representative: z.object({ name: z.string(), role: z.string() }),
  branches: z.array(branchSchema),
  verifiedAt: z.string().nullable(),
  documents: z.array(z.object({ name: z.string(), status: z.enum(['verified', 'pending']) })),
});
export type HospitalOrg = z.infer<typeof hospitalOrgSchema>;

/** POST /hospital/auth/login { email, password } */
export const hospitalLoginResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  expiresIn: z.number(),
  staff: hospitalStaffSchema,
  hospital: z.object({ id: z.string(), name: z.string(), branches: z.array(branchSchema) }),
});
export type HospitalLoginResponse = z.infer<typeof hospitalLoginResponseSchema>;

export const requestStepSchema = z.object({
  key: z.enum(['submitted', 'consent', 'assessment', 'approved', 'deposit', 'settlement']),
  label: z.string(),
  state: z.enum(['done', 'current', 'waiting', 'stopped']),
});

/** A financing request as the hospital sees it. */
export const hospitalRequestSchema = z.object({
  id: z.string(),
  reference: z.string(),
  patient: z.object({ label: z.string(), maskedPhone: z.string() }),
  treatmentCategory: z.string(),
  totalCost: z.number(),
  /** Whether treatment can go ahead. */
  eligibility: z.enum(['pending', 'awaiting_patient', 'eligible', 'not_eligible']).optional(),
  branchId: z.string(),
  billReference: z.string().nullable(),
  note: z.string().nullable(),
  documents: z.array(z.string()),
  status: applicationStatusSchema,
  /** Plain words for the hospital; never includes assessment reasons. */
  statusNote: z.string().nullable(),
  createdBy: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  steps: z.array(requestStepSchema),
});
export type HospitalRequest = z.infer<typeof hospitalRequestSchema>;

/** POST /hospital/requests */
export type NewHospitalRequest = {
  patientId: string;
  treatmentCategory: string;
  branchId: string;
  totalCost: number;
  billReference?: string;
  note?: string;
  documents: string[];
  draft?: boolean;
};

export const patientLookupSchema = z.object({
  found: z.boolean(),
  patientId: z.string().nullable(),
  label: z.string().nullable(),
  maskedPhone: z.string().nullable(),
});
export type PatientLookup = z.infer<typeof patientLookupSchema>;

export const settlementSchema = z.object({
  id: z.string(),
  requestId: z.string(),
  reference: z.string(),
  approvedAmount: z.number(),
  contribution: z.enum(['pending', 'confirmed']),
  status: z.enum(['pending', 'processing', 'settled', 'failed', 'disputed']),
  transactionRef: z.string(),
  settledAt: z.string().nullable(),
  receipt: z.boolean(),
  failureReason: z.string().nullable(),
});
export type Settlement = z.infer<typeof settlementSchema>;

export const disputeSchema = z.object({
  id: z.string(),
  reference: z.string(),
  settlementId: z.string(),
  issueType: z.string(),
  description: z.string(),
  evidence: z.array(z.string()),
  status: z.enum(['open', 'reviewing', 'resolved']),
  createdAt: z.string(),
});
export type Dispute = z.infer<typeof disputeSchema>;

export const hospitalTransactionSchema = z.object({
  reference: z.string(),
  requestId: z.string(),
  type: z.enum(['settlement', 'deposit', 'refund', 'adjustment']),
  date: z.string(),
  amount: z.number(),
  status: z.enum(['settled', 'confirmed', 'processing', 'pending', 'failed']),
});
export type HospitalTransaction = z.infer<typeof hospitalTransactionSchema>;

/** GET /hospital/dashboard */
export const hospitalDashboardSchema = z.object({
  requests: z.object({
    total: z.number(),
    thisMonth: z.number(),
    pending: z.number(),
    needPatientAction: z.number(),
    approved: z.number(),
    declined: z.number(),
  }),
  settlement: z.object({
    awaitingDeposit: z.number(),
    oldestDepositDays: z.number(),
    awaiting: z.number(),
    completed: z.number(),
    completedThisMonth: z.number(),
    totalValue: z.number(),
    valueThisMonth: z.number(),
    approvedValue: z.number(),
    contributionsValue: z.number(),
    pendingValue: z.number(),
  }),
  reconciliation: z.object({ matched: z.number(), differences: z.number() }),
  recent: z.array(hospitalTransactionSchema),
});
export type HospitalDashboard = z.infer<typeof hospitalDashboardSchema>;

export const hospitalAgreementSchema = z.object({
  version: z.string(),
  status: z.enum(['active', 'pending']),
  acceptedAt: z.string(),
  acceptedBy: z.string(),
  settlementTiming: z.string(),
  serviceFee: z.string(),
  nextReview: z.string(),
  clauses: z.array(z.object({ title: z.string(), summary: z.string(), text: z.string() })),
});
export type HospitalAgreement = z.infer<typeof hospitalAgreementSchema>;

export const hospitalNoticeSchema = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  createdAt: z.string(),
  unread: z.boolean(),
  href: z.string().nullable(),
});
export type HospitalNotice = z.infer<typeof hospitalNoticeSchema>;

/** What each role can open. The API enforces this; the portal mirrors it. */
export const hospitalAccess = {
  dashboard: ['administrator', 'finance_officer', 'front_desk'],
  requests: ['administrator', 'finance_officer', 'front_desk', 'medical_staff'],
  createRequest: ['administrator', 'front_desk'],
  settlements: ['administrator', 'finance_officer'],
  reports: ['administrator', 'finance_officer'],
  staff: ['administrator'],
  profile: ['administrator'],
  agreement: ['administrator', 'finance_officer'],
} satisfies Record<string, HospitalRole[]>;
export type HospitalArea = keyof typeof hospitalAccess;
export const canOpen = (role: HospitalRole, area: HospitalArea) =>
  (hospitalAccess[area] as HospitalRole[]).includes(role);
