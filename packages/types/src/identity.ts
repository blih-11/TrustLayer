import { z } from 'zod';

// NIN and BVN verification (C-K / H-N). Built in the API. The BVN step needs a verified NIN.

export const ninSchema = z.string().regex(/^\d{11}$/, 'NIN has 11 digits');
export const bvnSchema = z.string().regex(/^\d{11}$/, 'BVN has 11 digits');

export const checkStatusSchema = z.enum([
  'not_started',
  'pending',
  'verified',
  'in_review',
  'failed',
]);
export type CheckStatus = z.infer<typeof checkStatusSchema>;

/** GET /identity → 200 */
export const identityStatusSchema = z.object({
  /** basic: account only. full: NIN and BVN verified. in_review: a person is checking. */
  access: z.enum(['basic', 'full', 'in_review']),
  nin: checkStatusSchema,
  bvn: checkStatusSchema,
});
export type IdentityStatus = z.infer<typeof identityStatusSchema>;

/** POST /identity/nin { nin } → 200 with partly hidden details for the user to confirm. 404 if not found. */
export const ninLookupResponseSchema = z.object({
  name: z.string(),
  dateOfBirth: z.string(),
  phoneMasked: z.string(),
});
export type NinLookupResponse = z.infer<typeof ninLookupResponseSchema>;

/** POST /identity/nin/confirm { confirmed } → IdentityStatus */
/** POST /identity/bvn { bvn } → 200; a code goes to the phone linked to the BVN. */
export const bvnStartResponseSchema = z.object({ phoneMasked: z.string() });
export type BvnStartResponse = z.infer<typeof bvnStartResponseSchema>;
/** POST /identity/bvn/verify { code } → IdentityStatus (400 wrong code) */
