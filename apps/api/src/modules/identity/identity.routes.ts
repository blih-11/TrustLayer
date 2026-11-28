import { Router } from 'express';
import { z } from 'zod';
import { startRegistration, verifyRegistration } from './identity.service.js';
import { signSetupToken } from './tokens.js';

const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{7,14}$/);
const emailSchema = z.string().trim().toLowerCase().email();

const registerBody = z
  .object({
    phone: phoneSchema.optional(),
    email: emailSchema.optional(),
  })
  .refine((v) => Boolean(v.phone) !== Boolean(v.email), {
    message: 'Provide either phone or email, not both',
  });

const verifyBody = z
  .object({
    phone: phoneSchema.optional(),
    email: emailSchema.optional(),
    code: z.string().regex(/^\d{6}$/),
  })
  .refine((v) => Boolean(v.phone) !== Boolean(v.email), {
    message: 'Provide either phone or email, not both',
  });

export const identityRouter = Router();

identityRouter.post('/register', async (req, res) => {
  const parsed = registerBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request' });
    return;
  }

  const { phone, email } = parsed.data;
  try {
    if (phone) await startRegistration('phone', phone);
    else if (email) await startRegistration('email', email);

    // Same answer whether or not the account already existed.
    res
      .status(202)
      .json({ message: 'If the details are valid, a verification code has been sent.' });
  } catch (err) {
    console.error('Registration failed:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

identityRouter.post('/verify', async (req, res) => {
  const parsed = verifyBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request' });
    return;
  }

  const { phone, email, code } = parsed.data;
  try {
    const userId = phone
      ? await verifyRegistration('phone', phone, code)
      : await verifyRegistration('email', email as string, code);

    if (!userId) {
      res.status(400).json({ error: 'Invalid or expired code' });
      return;
    }
    res.json({ verified: true, setupToken: await signSetupToken(userId) });
  } catch (err) {
    console.error('Verification failed:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});
