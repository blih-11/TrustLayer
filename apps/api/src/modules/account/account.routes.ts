import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate } from '../identity/auth.middleware.js';
import {
  CONSENT_PURPOSES,
  SPACES,
  enroll,
  getEnrollments,
  getProfile,
  listConsents,
  saveProfile,
  setConsent,
  type ConsentPurpose,
  type Space,
} from './account.service.js';

// A real calendar date, not in the future, not absurdly old.
function isPlausibleBirthDate(value: string): boolean {
  const [y, m, d] = value.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  const real =
    date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  return real && y >= 1900 && value <= new Date().toISOString().slice(0, 10);
}

// Letters, spaces, hyphens, apostrophes, accents: anything except control characters.
const name = z
  .string()
  .trim()
  .min(1)
  .max(60)
  .refine((v) => !/\p{C}/u.test(v));

const profileBody = z
  .object({
    firstName: name.optional(),
    lastName: name.optional(),
    dateOfBirth: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .refine(isPlausibleBirthDate)
      .optional(),
    email: z.string().trim().toLowerCase().email().max(254).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0);

const consentBody = z.object({ granted: z.boolean() }).strict();

function userId(req: Request, res: Response): string | null {
  const id = req.auth?.userId;
  if (!id) {
    res.status(401).json({ error: 'Unauthorized' });
    return null;
  }
  return id;
}

// ------------------------------------------------------------------ /me/profile

export const profileRouter = Router();

profileRouter.get('/', authenticate, async (req, res) => {
  const id = userId(req, res);
  if (!id) return;
  res.json(await getProfile(id));
});

profileRouter.patch('/', authenticate, async (req, res) => {
  const id = userId(req, res);
  if (!id) return;
  const parsed = profileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request' });
    return;
  }
  const saved = await saveProfile(id, parsed.data);
  if (!saved) {
    res.status(400).json({ error: 'First and last name are required' });
    return;
  }
  res.json(saved);
});

// ------------------------------------------------------------ /me/enrollments

export const enrollmentsRouter = Router();

enrollmentsRouter.get('/', authenticate, async (req, res) => {
  const id = userId(req, res);
  if (!id) return;
  res.json(await getEnrollments(id));
});

enrollmentsRouter.post('/:space', authenticate, async (req, res) => {
  const id = userId(req, res);
  if (!id) return;
  const space = req.params.space as Space;
  if (!SPACES.includes(space)) {
    res.status(404).json({ error: 'Not found' });
    return;
  }
  res.json(await enroll(id, space));
});

// ----------------------------------------------------------------- /consents

export const consentsRouter = Router();

consentsRouter.get('/', authenticate, async (req, res) => {
  const id = userId(req, res);
  if (!id) return;
  res.json(await listConsents(id));
});

consentsRouter.put('/:purpose', authenticate, async (req, res) => {
  const id = userId(req, res);
  if (!id) return;
  const purpose = req.params.purpose as ConsentPurpose;
  if (!CONSENT_PURPOSES.includes(purpose)) {
    res.status(404).json({ error: 'Not found' });
    return;
  }
  const parsed = consentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request' });
    return;
  }
  const result = await setConsent(id, purpose, parsed.data.granted, req.auth?.sessionId);
  if (!result.ok && result.reason === 'step_up') {
    res.status(403).json({ error: 'Confirm your PIN to continue.' });
    return;
  }
  if (!result.ok) {
    res.status(409).json({ error: 'Identity details are required while the account is open' });
    return;
  }
  res.json(result.consent);
});
