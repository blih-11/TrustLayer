import { z } from 'zod';
import type { Space } from './spaces';

// Profile and enrollments are built in the API (GET and PATCH /me/profile, GET /me/enrollments
// and POST /me/enrollments/:space). Devices are still proposed.

/** PATCH /me/profile → 200 (Healthcare H4 Basic details, Credit C15 Personal details) */
export const profileSchema = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  /** Contact email kept on the profile when sign-up used a phone number. */
  email: z.string().email().optional(),
});
export type Profile = z.infer<typeof profileSchema>;

/** Which spaces the user has finished onboarding for. GET /me/enrollments */
export const enrollmentsSchema = z.object({
  credit: z.string().nullable(),
  health: z.string().nullable(),
});
export type Enrollments = z.infer<typeof enrollmentsSchema>;
export type EnrollSpace = Space;
