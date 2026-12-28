import { Router, type Response } from 'express';
import { z } from 'zod';
import { SendFailed } from '../notifications/notifier.js';
import { CodeLimitReached } from '../notifications/sendLimit.js';
import { startPasswordReset } from './identity.service.js';
import { createWebSession, loginWithPassword, resetPassword } from './password.service.js';
import { signSetupToken, verifySetupToken } from './tokens.js';

const contact = {
  phone: z
    .string()
    .trim()
    .regex(/^\+[1-9]\d{7,14}$/)
    .optional(),
  email: z.string().trim().toLowerCase().email().optional(),
};
const exactlyOne = (v: { phone?: string | undefined; email?: string | undefined }) =>
  Boolean(v.phone) !== Boolean(v.email);

export const newPassword = z.string().min(10).max(128);

const loginBody = z.object({ ...contact, password: z.string().min(1).max(128) }).refine(exactlyOne);
const forgotBody = z.object(contact).refine(exactlyOne);
const resetBody = z.object({ setupToken: z.string().min(1), password: newPassword });
const webBody = z.object({ setupToken: z.string().min(1) });

const invalid = (res: Response) => res.status(400).json({ error: 'Invalid request' });
const expired = (res: Response) =>
  res.status(401).json({ error: 'This sign-in has expired. Start again.' });

// Mounted under /auth.
export const passwordRouter = Router();

passwordRouter.post('/login/password', async (req, res) => {
  const body = loginBody.safeParse(req.body);
  if (!body.success) return void invalid(res);
  const { phone, email, password } = body.data;
  const result = phone
    ? await loginWithPassword('phone', phone, password)
    : await loginWithPassword('email', email!, password);

  if (result.ok) {
    const setupToken = await signSetupToken(result.userId, 'password');
    res.json({ verified: true, setupToken, hasPin: result.hasPin });
  } else if (result.reason === 'locked') {
    const { retryAfterSeconds } = result;
    res.status(423).json({ error: 'Too many attempts. Try again later.', retryAfterSeconds });
  } else res.status(401).json({ error: 'Invalid credentials' });
});

passwordRouter.post('/password/forgot', async (req, res) => {
  const body = forgotBody.safeParse(req.body);
  if (!body.success) return void invalid(res);
  const { phone, email } = body.data;
  try {
    if (phone) await startPasswordReset('phone', phone);
    else await startPasswordReset('email', email!);
  } catch (err) {
    // Only real accounts get this far, so errors are logged and the answer stays the same.
    if (!(err instanceof SendFailed || err instanceof CodeLimitReached)) throw err;
    console.error('Password reset code not sent:', err.message);
  }
  res.status(202).json({ message: 'If an account matches, we sent a code.' });
});

passwordRouter.post('/password/reset', async (req, res) => {
  const body = resetBody.safeParse(req.body);
  if (!body.success) return void invalid(res);
  const claims = await verifySetupToken(body.data.setupToken);
  // Only a code proves the contact: knowing the old password is not enough to replace it.
  if (claims?.via !== 'code') return void expired(res);
  if (!(await resetPassword(claims.userId, claims.jti, body.data.password))) {
    return void expired(res);
  }
  res.status(204).send();
});

passwordRouter.post('/web-session', async (req, res) => {
  const body = webBody.safeParse(req.body);
  if (!body.success) return void invalid(res);
  const claims = await verifySetupToken(body.data.setupToken);
  const tokens = claims && (await createWebSession(claims.userId, claims.jti));
  if (!tokens) return void expired(res);
  res.json(tokens);
});
