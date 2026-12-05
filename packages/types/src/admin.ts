import { z } from 'zod';

// PROPOSED contracts for the internal admin console (TrustLayer operations). Amounts are whole naira.
// Every action here writes an audit entry. AI output is advice only; a staff member decides.

export const adminRoleSchema = z.enum(['operations', 'risk_finance', 'super_admin']);
export type AdminRole = z.infer<typeof adminRoleSchema>;
export const adminRoleLabel: Record<AdminRole, string> = {
  operations: 'Operations',
  risk_finance: 'Risk and finance officer',
  super_admin: 'Super administrator',
};

export const adminStaffSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: adminRoleSchema,
  status: z.enum(['active', 'disabled']),
  lastActiveAt: z.string().nullable(),
});
export type AdminStaff = z.infer<typeof adminStaffSchema>;

/** POST /admin/auth/login → a challenge; POST /admin/auth/verify → tokens. Two-step verification is always on. */
export const adminChallengeSchema = z.object({
  challengeId: z.string(),
  method: z.literal('authenticator'),
  hint: z.string(),
});
export const adminLoginResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  expiresIn: z.number(),
  staff: adminStaffSchema,
});

const docSchema = z.object({
  name: z.string(),
  file: z.string(),
  status: z.enum(['verified', 'needs_check', 'rejected', 'requested']),
});
export type ReviewDocument = z.infer<typeof docSchema>;

export const consumerSchema = z.object({
  id: z.string(),
  name: z.string(),
  maskedPhone: z.string(),
  maskedEmail: z.string().nullable(),
  spaces: z.array(z.enum(['credit', 'health'])),
  identity: z.enum(['basic', 'full', 'in_review']),
  status: z.enum(['active', 'suspended']),
  joinedAt: z.string(),
  lastActiveAt: z.string(),
  devices: z.number(),
  consents: z.array(z.object({ purpose: z.string(), granted: z.boolean(), at: z.string() })),
  flags: z.array(z.string()),
});
export type Consumer = z.infer<typeof consumerSchema>;

export const reviewStatusSchema = z.enum([
  'pending_review',
  'active',
  'suspended',
  'rejected',
  'documents_requested',
]);
export type ReviewStatus = z.infer<typeof reviewStatusSchema>;

export const adminHospitalSchema = z.object({
  id: z.string(),
  name: z.string(),
  city: z.string(),
  branches: z.number(),
  status: reviewStatusSchema,
  submittedAt: z.string(),
  agreementSigned: z.boolean(),
  documents: z.array(docSchema),
  decisionNote: z.string().nullable(),
  activeRequests: z.number(),
});
export type AdminHospital = z.infer<typeof adminHospitalSchema>;

export const adminInstitutionSchema = z.object({
  id: z.string(),
  name: z.string(),
  licence: z.string(),
  status: reviewStatusSchema,
  submittedAt: z.string(),
  plan: z.string(),
  documents: z.array(docSchema),
  decisionNote: z.string().nullable(),
  assessmentsThisMonth: z.number(),
});
export type AdminInstitution = z.infer<typeof adminInstitutionSchema>;

export const adminApplicationSchema = z.object({
  id: z.string(),
  reference: z.string(),
  hospital: z.string(),
  patientRef: z.string(),
  status: z.enum(['under_review', 'escalated', 'more_information', 'approved', 'declined']),
  treatmentTotal: z.number(),
  contribution: z.number(),
  financed: z.number(),
  months: z.number(),
  submittedAt: z.string(),
  ai: z.object({
    recommendation: z.enum(['approve', 'review', 'decline']),
    confidence: z.number(),
    model: z.string(),
    freshness: z.string(),
  }),
  supporting: z.array(z.object({ label: z.string(), ok: z.boolean(), detail: z.string() })),
  owner: z.string().nullable(),
  notes: z.array(z.object({ by: z.string(), text: z.string(), at: z.string() })),
});
export type AdminApplication = z.infer<typeof adminApplicationSchema>;

export const adminSettlementSchema = z.object({
  id: z.string(),
  txRef: z.string(),
  requestRef: z.string(),
  hospital: z.string(),
  amount: z.number(),
  status: z.enum(['awaiting_approval', 'processing', 'settled', 'failed', 'investigating']),
  conditions: z.object({
    depositConfirmed: z.boolean(),
    agreementSigned: z.boolean(),
    accountVerified: z.boolean(),
  }),
  failureReason: z.string().nullable(),
  createdAt: z.string(),
  settledAt: z.string().nullable(),
  events: z.array(z.object({ at: z.string(), text: z.string() })),
  approvedBy: z.string().nullable(),
});
export type AdminSettlement = z.infer<typeof adminSettlementSchema>;

export const repaymentAccountSchema = z.object({
  id: z.string(),
  reference: z.string(),
  patientRef: z.string(),
  hospital: z.string(),
  financed: z.number(),
  outstanding: z.number(),
  nextDue: z.string().nullable(),
  daysOverdue: z.number(),
  status: z.enum(['current', 'overdue', 'arrangement', 'repaid']),
  instalments: z.array(
    z.object({
      n: z.number(),
      due: z.string(),
      amount: z.number(),
      status: z.enum(['paid', 'due', 'overdue', 'upcoming']),
    }),
  ),
  contacts: z.array(
    z.object({ at: z.string(), by: z.string(), channel: z.string(), note: z.string() }),
  ),
  arrangement: z.object({ newDate: z.string(), note: z.string() }).nullable(),
});
export type RepaymentAccount = z.infer<typeof repaymentAccountSchema>;

export const riskSchema = z.object({
  outstanding: z.number(),
  activeAccounts: z.number(),
  overdue: z.number(),
  overdueAccounts: z.number(),
  capitalAvailable: z.number(),
  par: z.number(),
  byHospital: z.array(z.object({ label: z.string(), share: z.number() })),
  bySegment: z.array(z.object({ label: z.string(), share: z.number() })),
  limits: z.object({ maxPerHospital: z.number(), maxPerRequest: z.number(), parLimit: z.number() }),
  breaches: z.array(z.string()),
});
export type Risk = z.infer<typeof riskSchema>;

export const financeSchema = z.object({
  capital: z.number(),
  disbursed: z.number(),
  collected: z.number(),
  fees: z.number(),
  receivable: z.number(),
  monthly: z.array(z.object({ month: z.string(), disbursed: z.number(), collected: z.number() })),
  ledger: z.array(
    z.object({
      id: z.string(),
      date: z.string(),
      description: z.string(),
      account: z.string(),
      debit: z.number(),
      credit: z.number(),
    }),
  ),
  reconciliation: z.object({ matched: z.number(), unmatched: z.number(), lastRun: z.string() }),
});
export type Finance = z.infer<typeof financeSchema>;

export const auditEntrySchema = z.object({
  id: z.string(),
  at: z.string(),
  kind: z.enum(['admin_action', 'consent', 'access', 'incident']),
  actor: z.string(),
  action: z.string(),
  subject: z.string(),
  result: z.enum(['success', 'logged', 'failed']),
});
export type AuditEntry = z.infer<typeof auditEntrySchema>;

export const adminOverviewSchema = z.object({
  counts: z.object({
    applicationsToReview: z.number(),
    escalated: z.number(),
    settlementsToApprove: z.number(),
    failedSettlements: z.number(),
    overdueAccounts: z.number(),
    par: z.number(),
    hospitalApplications: z.number(),
    institutionApplications: z.number(),
    openDisputes: z.number(),
  }),
  queue: z.array(
    z.object({
      id: z.string(),
      item: z.string(),
      type: z.string(),
      ageHours: z.number(),
      owner: z.string().nullable(),
      href: z.string(),
    }),
  ),
});
export type AdminOverview = z.infer<typeof adminOverviewSchema>;

export const adminNoticeSchema = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  createdAt: z.string(),
  unread: z.boolean(),
  href: z.string().nullable(),
});

/** What each role can open. The API enforces this; the console mirrors it. */
export const adminAccess = {
  overview: ['operations', 'risk_finance', 'super_admin'],
  users: ['operations', 'super_admin'],
  hospitals: ['operations', 'super_admin'],
  institutions: ['operations', 'super_admin'],
  applications: ['operations', 'risk_finance', 'super_admin'],
  settlements: ['operations', 'risk_finance', 'super_admin'],
  approveSettlement: ['risk_finance', 'super_admin'],
  repayments: ['operations', 'risk_finance', 'super_admin'],
  risk: ['risk_finance', 'super_admin'],
  editLimits: ['super_admin', 'risk_finance'],
  finance: ['risk_finance', 'super_admin'],
  audit: ['super_admin', 'risk_finance'],
  settings: ['super_admin'],
} satisfies Record<string, AdminRole[]>;
export type AdminArea = keyof typeof adminAccess;
export const adminCan = (role: AdminRole, area: AdminArea) =>
  (adminAccess[area] as AdminRole[]).includes(role);
