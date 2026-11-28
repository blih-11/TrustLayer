import { Router } from 'express';
import { z } from 'zod';
import { startRegistration } from './identity.service.js';

const registerBody = z
  .object({
    phone: z
      .string()
      .trim()
      .regex(/^\+[1-9]\d{7,14}$/)
      .optional(),
    email: z.string().trim().toLowerCase().email().optional(),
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
