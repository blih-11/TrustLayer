import { z } from 'zod';

// Built in the API: GET /consents and PUT /consents/:purpose. Every change is kept in a permanent
// history. Identity cannot be switched off (409).

/** Each data source a user can switch on or off (Credit I3 / C8). */
export const consentPurposeSchema = z.enum([
  'identity',
  'bank_transactions',
  'mobile_money',
  'credit_bureau',
  'documents',
]);
export type ConsentPurpose = z.infer<typeof consentPurposeSchema>;

export const consentSchema = z.object({
  purpose: consentPurposeSchema,
  granted: z.boolean(),
  /** Required purposes cannot be turned off without closing the account. */
  required: z.boolean(),
  updatedAt: z.string().nullable(),
  expiresAt: z.string().nullable(),
});
export type Consent = z.infer<typeof consentSchema>;

/** GET /consents → 200 */
export const consentListSchema = z.array(consentSchema);

/** PUT /consents/:purpose → 200 */
export const consentUpdateSchema = z.object({ granted: z.boolean() });
export type ConsentUpdate = z.infer<typeof consentUpdateSchema>;

export const consentLabels: Record<ConsentPurpose, { title: string; detail: string }> = {
  identity: { title: 'Identity details', detail: 'Required to verify you' },
  bank_transactions: { title: 'Bank transactions', detail: 'Income and spending patterns' },
  mobile_money: { title: 'Mobile money', detail: 'Additional income signals' },
  credit_bureau: { title: 'Credit bureau data', detail: 'Existing obligations' },
  documents: { title: 'Invoices and receipts', detail: 'Documents you upload' },
};
