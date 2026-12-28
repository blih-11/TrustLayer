import { Router, type Response } from 'express';
import { z } from 'zod';
import { startRegistration, verifyRegistration } from './identity.service.js';
import { createPinAndSession } from './pin.service.js';
import { resetPin, trustNewDevice, userHasPin, type DeviceResult } from './device.service.js';
import { loginWithPin } from './login.service.js';
import { refreshSession, logoutSession, logoutAllSessions } from './refresh.service.js';
import { SendFailed } from '../notifications/notifier.js';
import { CodeLimitReached } from '../notifications/sendLimit.js';
import { newPassword } from './password.routes.js';
import { authenticate } from './auth.middleware.js';
import { signSetupToken, verifySetupToken } from './tokens.js';

const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{7,14}$/);
const emailSchema = z.string().trim().toLowerCase().email();

const registerBody = z
  .object({
    phone: phoneSchema.optional(),
    email: emailSchema.optional(),
    password: newPassword.optional(),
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

const pinBody = z.object({
  setupToken: z.string().min(1),
  pin: z.string().regex(/^\d{6}$/),
  device: z.object({
    platform: z.enum(['ios', 'android']),
    label: z.string().trim().max(100).optional(),
  }),
});

const loginBody = z
  .object({
    phone: phoneSchema.optional(),
    email: emailSchema.optional(),
    deviceId: z.string().uuid(),
    pin: z.string().regex(/^\d{6}$/),
  })
  .refine((v) => Boolean(v.phone) !== Boolean(v.email), {
    message: 'Provide either phone or email, not both',
  });

const refreshBody = z.object({
  refreshToken: z.string().min(20).max(200),
});

export const identityRouter = Router();

identityRouter.post('/register', async (req, res) => {
  const parsed = registerBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request' });
    return;
  }

  const { phone, email, password } = parsed.data;
  try {
    if (phone) await startRegistration('phone', phone, password);
    else if (email) await startRegistration('email', email, password);

    // Same answer whether or not the account already existed.
    res
      .status(202)
      .json({ message: 'If the details are valid, a verification code has been sent.' });
  } catch (err) {
    console.error('Registration failed:', err);
    if (err instanceof CodeLimitReached) {
      const { message, retryAfterSeconds } = err;
      res.status(429).json({ error: message, retryAfterSeconds });
      return;
    }
    if (err instanceof SendFailed) {
      res.status(503).json({ error: 'We could not send your code. Please try again.' });
      return;
    }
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
    res.json({
      verified: true,
      setupToken: await signSetupToken(userId, 'code'),
      hasPin: await userHasPin(userId),
    });
  } catch (err) {
    console.error('Verification failed:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

identityRouter.post('/pin', async (req, res) => {
  const parsed = pinBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request' });
    return;
  }

  const { setupToken, pin, device } = parsed.data;
  try {
    const claims = await verifySetupToken(setupToken);
    if (!claims) {
      res.status(401).json({ error: 'Invalid or expired setup token' });
      return;
    }

    const result = await createPinAndSession(claims.userId, claims.jti, pin, device);
    if (!result.ok) {
      if (result.reason === 'weak_pin') {
        res.status(400).json({ error: 'PIN is too easy to guess' });
      } else {
        res.status(409).json({ error: 'Unable to set PIN for this account' });
      }
      return;
    }

    res.status(201).json({
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      deviceId: result.deviceId,
      expiresIn: result.expiresIn,
    });
  } catch (err) {
    console.error('PIN setup failed:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

identityRouter.post('/login', async (req, res) => {
  const parsed = loginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request' });
    return;
  }

  const { phone, email, deviceId, pin } = parsed.data;
  try {
    const result = phone
      ? await loginWithPin('phone', phone, deviceId, pin)
      : await loginWithPin('email', email as string, deviceId, pin);

    if (!result.ok) {
      if (result.reason === 'locked') {
        res.status(423).json({
          error: 'Too many attempts. Try again later.',
          retryAfterSeconds: result.retryAfterSeconds,
        });
      } else {
        res.status(401).json({ error: 'Invalid credentials' });
      }
      return;
    }

    res.json({
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      expiresIn: result.expiresIn,
    });
  } catch (err) {
    console.error('Login failed:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

identityRouter.post('/refresh', async (req, res) => {
  const parsed = refreshBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request' });
    return;
  }

  try {
    const result = await refreshSession(parsed.data.refreshToken);
    if (!result.ok) {
      res.status(401).json({ error: 'Session expired. Please sign in again.' });
      return;
    }
    res.json({
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      expiresIn: result.expiresIn,
    });
  } catch (err) {
    console.error('Refresh failed:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

identityRouter.post('/logout', async (req, res) => {
  const parsed = refreshBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request' });
    return;
  }

  try {
    await logoutSession(parsed.data.refreshToken);
    res.status(204).send();
  } catch (err) {
    console.error('Logout failed:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

identityRouter.post('/logout-all', authenticate, async (req, res) => {
  const userId = req.auth?.userId;
  if (!userId) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  try {
    await logoutAllSessions(userId);
    res.status(204).send();
  } catch (err) {
    console.error('Logout-all failed:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

function sendDeviceResult(res: Response, result: DeviceResult) {
  if (result.ok) {
    res.status(201).json({
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      deviceId: result.deviceId,
      expiresIn: result.expiresIn,
    });
    return;
  }
  switch (result.reason) {
    case 'invalid_token':
      res.status(401).json({ error: 'Invalid or expired setup token' });
      return;
    case 'weak_pin':
      res.status(400).json({ error: 'PIN is too easy to guess' });
      return;
    case 'invalid':
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    case 'locked':
      res.status(423).json({
        error: 'Too many attempts. Try again later.',
        retryAfterSeconds: result.retryAfterSeconds,
      });
      return;
    default:
      res.status(409).json({ error: 'Unable to complete this request' });
  }
}

// Existing account, new phone: setup token from a verified code, plus the current PIN.
identityRouter.post('/device', async (req, res) => {
  const parsed = pinBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request' });
    return;
  }

  const { setupToken, pin, device } = parsed.data;
  try {
    const claims = await verifySetupToken(setupToken);
    if (!claims) {
      res.status(401).json({ error: 'Invalid or expired setup token' });
      return;
    }
    sendDeviceResult(res, await trustNewDevice(claims.userId, claims.jti, pin, device));
  } catch (err) {
    console.error('Device trust failed:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// Forgot PIN: setup token from a verified code, plus a new PIN. Signs out every other session.
identityRouter.post('/pin/reset', async (req, res) => {
  const parsed = pinBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request' });
    return;
  }

  const { setupToken, pin, device } = parsed.data;
  try {
    const claims = await verifySetupToken(setupToken);
    // A new PIN needs a code: a password alone must not replace it.
    if (claims?.via !== 'code') {
      res.status(401).json({ error: 'Invalid or expired setup token' });
      return;
    }
    sendDeviceResult(res, await resetPin(claims.userId, claims.jti, pin, device));
  } catch (err) {
    console.error('PIN reset failed:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});
