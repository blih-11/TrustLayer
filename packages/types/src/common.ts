import { z } from 'zod';

/** E.164 phone number, e.g. +2348012345678 */
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{7,14}$/);

export const emailSchema = z.string().trim().toLowerCase().email();

export const otpSchema = z.string().regex(/^\d{6}$/);
export const pinSchema = z.string().regex(/^\d{6}$/);

/** Every error response from the API has this shape. */
export const apiErrorSchema = z.object({
  error: z.string(),
  retryAfterSeconds: z.number().optional(),
});
export type ApiError = z.infer<typeof apiErrorSchema>;

/** Exactly one of phone or email, as the API requires. */
export const contactSchema = z
  .object({ phone: phoneSchema.optional(), email: emailSchema.optional() })
  .refine((v) => Boolean(v.phone) !== Boolean(v.email), {
    message: 'Provide either phone or email, not both',
  });
export type Contact = z.infer<typeof contactSchema>;
