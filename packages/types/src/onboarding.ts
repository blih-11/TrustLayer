import { z } from 'zod';

/**
 * PROPOSED: self-serve onboarding for organisations (PRD 10.1 hospitals, 9.x institutions).
 * Hospital: details → documents → TrustLayer review → agreement → active.
 * Institution: details → documents → representative → plan → team → TrustLayer review → active.
 * Unauthenticated until activation; the application id plus a resume token identify the draft.
 */
export const orgKindSchema = z.enum(['hospital', 'institution']);
export type OrgKind = z.infer<typeof orgKindSchema>;

export const onboardingStatusSchema = z.enum([
  'draft',
  'under_review',
  /** Compliance asked for one more document; the rest of the review continues. */
  'more_information',
  /** Not approved yet: the listed issues must be fixed and resubmitted. */
  'changes_requested',
  /** Hospital only: verified, the agreement still has to be accepted. */
  'awaiting_agreement',
  'active',
]);
export type OnboardingStatus = z.infer<typeof onboardingStatusSchema>;

export const onboardingDocumentSchema = z.object({
  key: z.string(),
  label: z.string(),
  required: z.boolean(),
  fileName: z.string().nullable(),
  uploadedAt: z.string().nullable(),
  /** Set by compliance when this document must be replaced. */
  issue: z.string().nullable(),
});
export type OnboardingDocument = z.infer<typeof onboardingDocumentSchema>;

export const representativeSchema = z.object({
  fullName: z.string(),
  role: z.string(),
  email: z.string(),
  phone: z.string(),
  idType: z.string().optional(),
  idNumber: z.string().optional(),
  idFileName: z.string().nullable().optional(),
  confirmedAuthority: z.boolean().optional(),
});
export type Representative = z.infer<typeof representativeSchema>;

export const orgDetailsSchema = z.object({
  registeredName: z.string(),
  tradingName: z.string(),
  /** Hospital category or institution type. */
  category: z.string(),
  cacNumber: z.string(),
  address: z.string(),
  /** Hospital */
  branches: z.number().int().optional(),
  licenceNumber: z.string().optional(),
  /** Institution */
  regulator: z.string().optional(),
  website: z.string().optional(),
  businessEmail: z.string().optional(),
});
export type OrgDetails = z.infer<typeof orgDetailsSchema>;

export const inviteSchema = z.object({ email: z.string(), role: z.string() });
export type Invite = z.infer<typeof inviteSchema>;

export const reviewCheckSchema = z.object({
  key: z.string(),
  title: z.string(),
  body: z.string(),
  state: z.enum(['done', 'active', 'waiting', 'failed']),
});

export const onboardingApplicationSchema = z.object({
  id: z.string(),
  reference: z.string(),
  kind: orgKindSchema,
  status: onboardingStatusSchema,
  details: orgDetailsSchema.nullable(),
  representative: representativeSchema.nullable(),
  documents: z.array(onboardingDocumentSchema),
  plan: z.enum(['starter', 'professional', 'enterprise']).nullable(),
  invites: z.array(inviteSchema),
  submittedAt: z.string().nullable(),
  reviewedAt: z.string().nullable(),
  checks: z.array(reviewCheckSchema),
  /** The extra document compliance asked for (status more_information). */
  requestedDocument: z.object({ key: z.string(), title: z.string(), body: z.string() }).nullable(),
  agreementAcceptedAt: z.string().nullable(),
  activatedAt: z.string().nullable(),
  invitesSentAt: z.string().nullable(),
});
export type OnboardingApplication = z.infer<typeof onboardingApplicationSchema>;
