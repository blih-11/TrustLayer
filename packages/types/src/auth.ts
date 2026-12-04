import { z } from 'zod';
import { emailSchema, otpSchema, phoneSchema, pinSchema } from './common.js';

// Contracts for apps/api/src/modules/identity. Keep these in step with identity.routes.ts.

const contactFields = { phone: phoneSchema.optional(), email: emailSchema.optional() };
const exactlyOne = (v: { phone?: string; email?: string }) => Boolean(v.phone) !== Boolean(v.email);
const exactlyOneMessage = { message: 'Provide either phone or email, not both' };

/** POST /auth/register → 202 */
export const registerRequestSchema = z.object(contactFields).refine(exactlyOne, exactlyOneMessage);
export type RegisterRequest = z.infer<typeof registerRequestSchema>;
export const registerResponseSchema = z.object({ message: z.string() });
export type RegisterResponse = z.infer<typeof registerResponseSchema>;

/** POST /auth/verify → 200 */
export const verifyRequestSchema = z
  .object({ ...contactFields, code: otpSchema })
  .refine(exactlyOne, exactlyOneMessage);
export type VerifyRequest = z.infer<typeof verifyRequestSchema>;
export const verifyResponseSchema = z.object({ verified: z.literal(true), setupToken: z.string() });
export type VerifyResponse = z.infer<typeof verifyResponseSchema>;

export const devicePlatformSchema = z.enum(['ios', 'android']);
export type DevicePlatform = z.infer<typeof devicePlatformSchema>;

/** POST /auth/pin → 201 */
export const pinSetupRequestSchema = z.object({
  setupToken: z.string().min(1),
  pin: pinSchema,
  device: z.object({
    platform: devicePlatformSchema,
    label: z.string().trim().max(100).optional(),
  }),
});
export type PinSetupRequest = z.infer<typeof pinSetupRequestSchema>;

export const tokenPairSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  /** Seconds until the access token expires. */
  expiresIn: z.number(),
});
export type TokenPair = z.infer<typeof tokenPairSchema>;

export const pinSetupResponseSchema = tokenPairSchema.extend({ deviceId: z.string().uuid() });
export type PinSetupResponse = z.infer<typeof pinSetupResponseSchema>;

/** POST /auth/login → 200 (401 invalid, 423 locked) */
export const loginRequestSchema = z
  .object({ ...contactFields, deviceId: z.string().uuid(), pin: pinSchema })
  .refine(exactlyOne, exactlyOneMessage);
export type LoginRequest = z.infer<typeof loginRequestSchema>;
export const loginResponseSchema = tokenPairSchema;
export type LoginResponse = z.infer<typeof loginResponseSchema>;

/** POST /auth/refresh → 200, POST /auth/logout → 204 */
export const refreshRequestSchema = z.object({ refreshToken: z.string().min(20).max(200) });
export type RefreshRequest = z.infer<typeof refreshRequestSchema>;
export const refreshResponseSchema = tokenPairSchema;
export type RefreshResponse = z.infer<typeof refreshResponseSchema>;

/** GET /me → 200 */
export const userStatusSchema = z.enum(['pending', 'active', 'locked', 'closed']);
export const meResponseSchema = z.object({
  id: z.string().uuid(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  status: userStatusSchema,
  email_verified: z.boolean(),
  phone_verified: z.boolean(),
  created_at: z.string(),
});
export type MeResponse = z.infer<typeof meResponseSchema>;
