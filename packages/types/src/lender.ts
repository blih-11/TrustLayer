import { z } from 'zod';

// PROPOSED contracts for the lender dashboard (TrustLayer Credit for institutions). Amounts are whole naira.
// Lenders see only borrower-consented data. TrustLayer provides evidence; the lending decision stays with the lender.

export const lenderRoleSchema = z.enum(['administrator', 'credit_analyst', 'api_administrator']);
export type LenderRole = z.infer<typeof lenderRoleSchema>;
export const lenderRoleLabel: Record<LenderRole, string> = {
  administrator: 'Administrator',
  credit_analyst: 'Credit analyst',
  api_administrator: 'API administrator',
};

export const lenderStaffSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: lenderRoleSchema,
  status: z.enum(['active', 'invited', 'disabled']),
  lastActiveAt: z.string().nullable(),
});
export type LenderStaff = z.infer<typeof lenderStaffSchema>;

export const institutionSchema = z.object({
  id: z.string(),
  name: z.string(),
  registeredName: z.string(),
  licence: z.string(),
  registrationNumber: z.string(),
  address: z.string(),
  contactEmail: z.string(),
  contactPhone: z.string(),
  verifiedAt: z.string().nullable(),
  dataProtectionOfficer: z.string(),
});
export type Institution = z.infer<typeof institutionSchema>;

export const lenderLoginResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  expiresIn: z.number(),
  staff: lenderStaffSchema,
  institution: z.object({ id: z.string(), name: z.string() }),
});

export const assessmentStatusSchema = z.enum([
  'awaiting_consent',
  'in_progress',
  'completed',
  'declined',
  'expired',
  'closed',
]);
export type AssessmentStatus = z.infer<typeof assessmentStatusSchema>;

export const assessmentSchema = z.object({
  id: z.string(),
  reference: z.string(),
  borrower: z.object({
    ref: z.string(),
    name: z.string(),
    kind: z.enum(['individual', 'business']),
    maskedPhone: z.string(),
  }),
  purpose: z.string(),
  type: z.string(),
  channel: z.enum(['sms', 'email', 'both']),
  status: assessmentStatusSchema,
  requestedAt: z.string(),
  updatedAt: z.string(),
  requestedBy: z.object({ id: z.string(), name: z.string() }),
  consent: z
    .object({ grantedAt: z.string(), expiresAt: z.string(), revokedAt: z.string().nullable() })
    .nullable(),
  expiresAt: z.string(),
  timeline: z.array(
    z.object({
      label: z.string(),
      at: z.string().nullable(),
      state: z.enum(['done', 'current', 'waiting', 'failed', 'none']),
      detail: z.string(),
    }),
  ),
});
export type Assessment = z.infer<typeof assessmentSchema>;

export type NewAssessment = {
  borrowerName: string;
  phone: string;
  email?: string;
  borrowerRef?: string;
  purpose: string;
  type: string;
  channel: 'sms' | 'email' | 'both';
  proposedRepayment?: number;
};

const basis = z.enum(['verified_fact', 'ai_inference', 'entered_by_you']);
export const reportSchema = z.object({
  assessmentId: z.string(),
  reference: z.string(),
  borrowerRef: z.string(),
  reportDate: z.string(),
  purpose: z.string(),
  dataSources: z.array(z.string()),
  freshness: z.string(),
  outcome: z.object({
    headline: z.string(),
    summary: z.string(),
    review: z.enum(['awaiting_human_review', 'human_reviewed']),
  }),
  positive: z.array(z.string()),
  risks: z.array(z.object({ text: z.string(), severity: z.enum(['high', 'medium']) })),
  missing: z.array(z.string()),
  confidence: z.enum(['low', 'medium', 'high']),
  assessedAt: z.string(),
  modelVersion: z.string(),
  completeness: z.array(z.object({ source: z.string(), connected: z.boolean() })),
  affordability: z.object({
    disposableIncome: z.number(),
    proposedRepayment: z.number(),
    incomeStability: z.number(),
    stabilityNote: z.string(),
    obligationLoad: z.number(),
  }),
  obligations: z.array(z.object({ label: z.string(), amount: z.number(), basis })),
  evidence: z.array(
    z.object({
      title: z.string(),
      summary: z.string(),
      basis: basis.nullable(),
      details: z.array(z.string()),
    }),
  ),
  requests: z.array(
    z.object({
      kind: z.enum(['correction', 'human_review']),
      note: z.string(),
      status: z.enum(['open', 'done']),
      at: z.string(),
    }),
  ),
});
export type AssessmentReport = z.infer<typeof reportSchema>;

export const lenderDashboardSchema = z.object({
  total: z.number(),
  completed: z.number(),
  awaitingConsent: z.number(),
  avgMinutes: z.number(),
  trend: z.object({ total: z.number(), completed: z.number(), awaitingDelta: z.number() }),
  sparks: z.object({
    total: z.array(z.number()),
    completed: z.array(z.number()),
    awaiting: z.array(z.number()),
    time: z.array(z.number()),
  }),
  monthly: z.array(z.object({ month: z.string(), completed: z.number() })),
  breakdown: z.array(z.object({ status: assessmentStatusSchema, count: z.number() })),
});
export type LenderDashboard = z.infer<typeof lenderDashboardSchema>;

export const apiKeySchema = z.object({
  id: z.string(),
  env: z.enum(['production', 'sandbox']),
  masked: z.string(),
  createdAt: z.string(),
  lastUsedAt: z.string().nullable(),
  status: z.enum(['active', 'revoked']),
});
export type ApiKey = z.infer<typeof apiKeySchema>;

export const apiLogSchema = z.object({
  id: z.string(),
  at: z.string(),
  method: z.enum(['GET', 'POST', 'DELETE']),
  endpoint: z.string(),
  status: z.number(),
  statusText: z.string(),
  latencyMs: z.number(),
  key: z.enum(['production', 'sandbox']),
  requestId: z.string(),
});
export type ApiLog = z.infer<typeof apiLogSchema>;

export const apiOverviewSchema = z.object({
  keys: z.array(apiKeySchema),
  requests: z.number(),
  requestsTrend: z.number(),
  errorRate: z.number(),
  latencyMs: z.number(),
  webhookDeliveries: z.number(),
  webhookRate: z.number(),
  sparks: z.object({
    requests: z.array(z.number()),
    errors: z.array(z.number()),
    latency: z.array(z.number()),
    webhooks: z.array(z.number()),
  }),
  webhook: z.object({
    url: z.string(),
    status: z.enum(['healthy', 'failing']),
    lastError: z.string().nullable(),
    failingSince: z.string().nullable(),
    events: z.array(z.string()),
  }),
  recent: z.array(apiLogSchema),
});
export type ApiOverview = z.infer<typeof apiOverviewSchema>;

export const invoiceSchema = z.object({
  id: z.string(),
  number: z.string(),
  period: z.string(),
  issuedAt: z.string(),
  dueAt: z.string(),
  amount: z.number(),
  status: z.enum(['paid', 'due', 'failed']),
  lines: z.array(
    z.object({ label: z.string(), quantity: z.number(), unit: z.number(), total: z.number() }),
  ),
  vat: z.number(),
});
export type Invoice = z.infer<typeof invoiceSchema>;

export const billingSchema = z.object({
  plan: z.string(),
  renewsAt: z.string(),
  used: z.number(),
  allowance: z.number(),
  additionalCharges: z.number(),
  additionalNote: z.string(),
  nextInvoice: z.number(),
  nextInvoiceDue: z.string(),
  details: z.object({
    institution: z.string(),
    email: z.string(),
    paymentMethod: z.string(),
    currency: z.literal('NGN'),
  }),
  usageCost: z.array(z.object({ label: z.string(), amount: z.number() })),
  paymentFailed: z.object({ invoiceId: z.string(), reason: z.string() }).nullable(),
  invoices: z.array(invoiceSchema),
});
export type Billing = z.infer<typeof billingSchema>;

export const lenderNoticeSchema = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  createdAt: z.string(),
  unread: z.boolean(),
  href: z.string().nullable(),
});
export type LenderNotice = z.infer<typeof lenderNoticeSchema>;

/** What each role can open. The API enforces this; the portal mirrors it. */
export const lenderAccess = {
  dashboard: ['administrator'],
  assessments: ['administrator', 'credit_analyst'],
  reports: ['administrator', 'credit_analyst'],
  api: ['administrator', 'api_administrator'],
  billing: ['administrator'],
  team: ['administrator'],
  settings: ['administrator'],
} satisfies Record<string, LenderRole[]>;
export type LenderArea = keyof typeof lenderAccess;
export const lenderCan = (role: LenderRole, area: LenderArea) =>
  (lenderAccess[area] as LenderRole[]).includes(role);
