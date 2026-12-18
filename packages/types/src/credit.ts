import { z } from 'zod';

// PROPOSED contracts for the Credit space (not yet in the API). Amounts are whole naira.

export const sourceKindSchema = z.enum(['bank', 'mobile_money', 'credit_bureau', 'documents']);
export type SourceKind = z.infer<typeof sourceKindSchema>;

/** Freshness drives the pill on Data: Fresh, Older, Fix (reconnect), Connect. */
export const connectionStatusSchema = z.enum(['fresh', 'older', 'reconnect', 'not_connected']);
export type ConnectionStatus = z.infer<typeof connectionStatusSchema>;

/** GET /data/sources → one row per source on the Data tab */
export const dataSourceSchema = z.object({
  id: z.string(),
  kind: sourceKindSchema,
  title: z.string(),
  provider: z.string().nullable(),
  status: connectionStatusSchema,
  detail: z.string(),
  refreshedAt: z.string().nullable(),
  transactions: z.number().int(),
  period: z.string().nullable(),
});
export type DataSource = z.infer<typeof dataSourceSchema>;

/** GET /data/providers?q= → banks and wallets the user can connect (via Mono) */
export const providerSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(['bank', 'mobile_money']),
});
export type Provider = z.infer<typeof providerSchema>;

/** POST /data/connections { providerId } → the new source, or 502 when the provider fails */

export const documentTypeSchema = z.enum(['invoice', 'receipt', 'bank_statement']);
export type DocumentType = z.infer<typeof documentTypeSchema>;

export const extractedFieldSchema = z.object({
  key: z.enum(['counterparty', 'amount', 'date', 'category']),
  label: z.string(),
  value: z.string(),
  confident: z.boolean(),
});
export type ExtractedField = z.infer<typeof extractedFieldSchema>;

/** Uploaded invoice, receipt or statement and what the AI read from it. */
export const documentSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: documentTypeSchema,
  sizeKb: z.number(),
  status: z.enum(['reading', 'needs_check', 'unreadable', 'added']),
  duplicateOf: z.string().nullable(),
  fields: z.array(extractedFieldSchema),
  addedAt: z.string(),
});
export type Document = z.infer<typeof documentSchema>;

/** POST /documents { files: [{ name, type, sizeKb }] } → Document[] (mock reads names, not bytes) */
/** PATCH /documents/:id { fields?, confirm?: true } → Document. DELETE /documents/:id → 204 */

export const periodSchema = z.enum(['1M', '3M', '6M']);
export type Period = z.infer<typeof periodSchema>;

export const lineSchema = z.object({
  label: z.string(),
  detail: z.string(),
  amount: z.number(),
  share: z.number(),
});
export type Line = z.infer<typeof lineSchema>;

/**
 * Personal and business money are kept apart: each has its own summary and assessment, and
 * business sales are never counted as personal income. PROPOSED.
 */
export const financialProfileSchema = z.enum(['personal', 'business']);
export type FinancialProfile = z.infer<typeof financialProfileSchema>;

/** GET /me/financial-profiles · PUT /me/financial-profiles { kinds, businessName } (I3b) */
export const financialProfilesSchema = z.object({
  kinds: z.array(financialProfileSchema),
  businessName: z.string().nullable(),
});
export type FinancialProfiles = z.infer<typeof financialProfilesSchema>;

/** One small tile on Home ("Income · Steady · Every month"). */
export const highlightSchema = z.object({
  label: z.string(),
  value: z.string(),
  note: z.string(),
  tone: z.enum(['good', 'watch']),
  topic: z.string().nullable(),
});
export type Highlight = z.infer<typeof highlightSchema>;

/** GET /summary?period=&profile= → the Credit home */
export const summarySchema = z.object({
  period: periodSchema,
  profile: financialProfileSchema,
  /** "Personal" or the business name, shown on the hero card. */
  profileLabel: z.string(),
  highlights: z.array(highlightSchema),
  /** Payments we cannot explain or only guessed, waiting for the user's answer. */
  toReview: z.object({ count: z.number().int(), amount: z.number() }),
  monthLabel: z.string(),
  net: z.number(),
  moneyIn: z.number(),
  moneyOut: z.number(),
  months: z.array(z.object({ label: z.string(), moneyIn: z.number(), moneyOut: z.number() })),
  incomeSources: z.array(lineSchema),
  spending: z.array(lineSchema),
  activity: z.array(
    z.object({
      title: z.string(),
      detail: z.string(),
      amount: z.number().nullable(),
      when: z.string(),
    }),
  ),
  updatedAt: z.string(),
});
export type Summary = z.infer<typeof summarySchema>;

export const confidenceSchema = z.enum(['low', 'medium', 'high']);
export type Confidence = z.infer<typeof confidenceSchema>;

/** A finding is either read directly from data or the AI's interpretation of it. */
export const findingSchema = z.object({
  title: z.string(),
  body: z.string(),
  basis: z.enum(['verified_fact', 'ai_inference']),
});
export type Finding = z.infer<typeof findingSchema>;

export const unusualItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  amount: z.number(),
  detail: z.string(),
  status: z.enum(['review', 'expected', 'reported']),
});
export type UnusualItem = z.infer<typeof unusualItemSchema>;

/**
 * Financial neutrality: we never assume what money is for. Each transaction is verified
 * (confirmed by the user or a document), likely (a pattern, with how sure we are) or unknown
 * (left out of income and spending until the user explains it).
 */
export const evidenceStatusSchema = z.enum(['verified', 'likely', 'unknown']);
export type EvidenceStatus = z.infer<typeof evidenceStatusSchema>;

/** Something that lowers confidence in an assessment, with what the user can do about it (C6-e). */
export const verifyItemSchema = z.object({
  id: z.string(),
  group: z.enum(['verify', 'missing']),
  title: z.string(),
  body: z.string(),
  status: z.enum(['unknown', 'likely', 'missing']),
  confidence: z.number().nullable(),
  action: z.enum(['answer', 'confirm', 'upload', 'record']),
  actionLabel: z.string(),
  /** Transaction to open for "confirm". */
  transactionId: z.string().nullable(),
});
export type VerifyItem = z.infer<typeof verifyItemSchema>;

/** GET /analyses/latest?profile= (404 when none) · GET /analyses/:id */
export const analysisSchema = z.object({
  id: z.string(),
  profile: financialProfileSchema,
  /** Share of the money in the assessment by evidence status, in whole percent. */
  quality: z.object({ verified: z.number(), likely: z.number(), unknown: z.number() }),
  strengths: z.array(z.string()),
  risksSummary: z.array(z.string()),
  toVerify: z.array(verifyItemSchema),
  /** Plain label for the confidence band ("Low to medium"). */
  confidenceLabel: z.string(),
  createdAt: z.string(),
  status: z.enum(['in_progress', 'completed', 'data_issue']),
  outcome: z.enum(['steady', 'mixed', 'strained', 'insufficient']),
  headline: z.string(),
  summary: z.string(),
  confidence: confidenceSchema,
  sourcesLabel: z.string(),
  modelVersion: z.string(),
  income: z.object({
    total: z.number(),
    trend: z.string(),
    label: z.string(),
    months: z.array(z.object({ label: z.string(), amount: z.number() })),
    sources: z.array(lineSchema),
  }),
  spending: z.object({
    total: z.number(),
    label: z.string(),
    detail: z.string(),
    categories: z.array(lineSchema),
    note: findingSchema,
  }),
  cashflow: z.object({
    net: z.number(),
    label: z.string(),
    months: z.array(z.object({ label: z.string(), moneyIn: z.number(), moneyOut: z.number() })),
    note: findingSchema,
  }),
  obligations: z.object({
    monthly: z.number(),
    shareOfIncome: z.number(),
    label: z.string(),
    items: z.array(lineSchema),
    note: findingSchema,
  }),
  consistency: z.object({
    monthsWithIncome: z.number(),
    of: z.number(),
    label: z.string(),
    variation: z.string(),
    sources: z.array(z.object({ label: z.string(), detail: z.string(), pattern: z.string() })),
    note: findingSchema,
  }),
  unusual: z.object({ checked: z.number(), items: z.array(unusualItemSchema) }),
  factors: z.object({
    positive: z.array(findingSchema),
    risks: z.array(findingSchema),
    missing: z.array(findingSchema),
  }),
  evidence: z.array(
    z.object({
      sourceId: z.string(),
      title: z.string(),
      period: z.string(),
      status: connectionStatusSchema,
      transactions: z.number(),
      updated: z.string(),
    }),
  ),
});
export type Analysis = z.infer<typeof analysisSchema>;

/** GET /analyses → history rows */
export const analysisRowSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  status: analysisSchema.shape.status,
  headline: z.string(),
});
export type AnalysisRow = z.infer<typeof analysisRowSchema>;

/** POST /analyses { sourceIds, consent: true } → Analysis (status in_progress or data_issue) */

/** Correction or review request on an analysis (C7). */
export const reviewSchema = z.object({
  id: z.string(),
  reference: z.string(),
  topic: z.string(),
  description: z.string(),
  status: z.enum(['submitted', 'under_review', 'resolved']),
  createdAt: z.string(),
  resolution: z.string().nullable(),
});
export type Review = z.infer<typeof reviewSchema>;

/** GET /alerts, POST /alerts/:id/read, POST /alerts/:id/respond { response } */
export const alertSchema = z.object({
  id: z.string(),
  category: z.enum(['account', 'security']),
  kind: z.enum([
    'analysis',
    'connection',
    'consent',
    'sign_in',
    'new_device',
    'document',
    'payment',
    'application',
  ]),
  title: z.string(),
  body: z.string(),
  createdAt: z.string(),
  unread: z.boolean(),
  actionNeeded: z.boolean(),
});
export type Alert = z.infer<typeof alertSchema>;

/** GET /me/devices → devices signed in to the account (C10-b, CS3) */
export const deviceSchema = z.object({
  id: z.string(),
  label: z.string(),
  platform: z.string(),
  lastSeen: z.string(),
  current: z.boolean(),
  location: z.string(),
});
export type Device = z.infer<typeof deviceSchema>;

/** POST /ask { question, space } → TrustLayer Ask answer (AI-generated, never advice) */
export const askAnswerSchema = z.object({
  kind: z.enum(['answer', 'out_of_scope', 'needs_data', 'handoff']),
  text: z.string(),
  sources: z.array(z.string()),
  followUps: z.array(z.string()),
});
export type AskAnswer = z.infer<typeof askAnswerSchema>;

/** What a payment was for, as the user tells us (T2). */
export const answerKindSchema = z.enum(['sale', 'salary', 'gift', 'loan', 'own_account', 'other']);
export type AnswerKind = z.infer<typeof answerKindSchema>;

export const answerLabels: Record<AnswerKind, string> = {
  sale: 'Sale or client payment',
  salary: 'Salary or pay for work',
  gift: 'Gift or family support',
  loan: 'A loan I must repay',
  own_account: 'From my own account',
  other: 'Something else',
};

/** A payment we need the user to explain (unknown) or confirm (likely). PROPOSED. */
export const reviewTransactionSchema = z.object({
  id: z.string(),
  profile: financialProfileSchema,
  direction: z.enum(['in', 'out']),
  amount: z.number(),
  counterparty: z.string(),
  account: z.string(),
  date: z.string(),
  status: evidenceStatusSchema,
  /** For likely items: our guess, how sure we are and why. */
  guess: z
    .object({
      kind: answerKindSchema,
      label: z.string(),
      confidence: z.number(),
      reasons: z.array(z.string()),
    })
    .nullable(),
  canSee: z.string(),
  cannotTell: z.string(),
  answer: answerKindSchema.nullable(),
  /** What the answer changed, once answered ("Not counted as income"). */
  effect: z.string().nullable(),
});
export type ReviewTransaction = z.infer<typeof reviewTransactionSchema>;

/**
 * GET /transactions/review?profile= → T1 list
 * POST /transactions/:id/answer { kind, applyToSender } → ReviewTransaction (T2)
 * POST /transactions/:id/confirm { correct } → ReviewTransaction (T3; correct=false keeps it unknown)
 */
export const reviewListSchema = z.object({
  reviewed: z.number().int(),
  total: z.number().int(),
  items: z.array(reviewTransactionSchema),
});
export type ReviewList = z.infer<typeof reviewListSchema>;

/** A record the user adds by hand (cash-based earners). Lenders see it as self-reported. */
export const recordKindSchema = z.enum(['money_in', 'money_out', 'owed_to_me', 'i_owe']);
export type RecordKind = z.infer<typeof recordKindSchema>;

export const recordLabels: Record<RecordKind, string> = {
  money_in: 'Money in',
  money_out: 'Money out',
  owed_to_me: 'Someone owes me',
  i_owe: 'I owe someone',
};

/** GET /records · POST /records { kind, amount, note, date, profile, hasProof } (D1, D2) */
export const manualRecordSchema = z.object({
  id: z.string(),
  kind: recordKindSchema,
  amount: z.number(),
  note: z.string(),
  date: z.string(),
  profile: financialProfileSchema,
  hasProof: z.boolean(),
});
export type ManualRecord = z.infer<typeof manualRecordSchema>;

/** Most bank accounts a user can link (via Mono). Uploads and own records have no limit. */
export const MAX_LINKED_BANKS = 5;
