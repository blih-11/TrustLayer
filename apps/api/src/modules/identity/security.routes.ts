import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate } from './auth.middleware.js';
import { changePin, listDevices, removeDevice, stepUp, type PinCheck } from './security.service.js';

const pin = z.string().regex(/^\d{6}$/);

function sendPinResult(res: Response, result: PinCheck | { ok: false; reason: 'weak_pin' }) {
  if (result.ok) res.status(204).send();
  else if (result.reason === 'weak_pin') {
    res.status(400).json({ error: 'PIN is too easy to guess' });
  } else if (result.reason === 'locked') {
    const { retryAfterSeconds } = result;
    res.status(423).json({ error: 'Too many attempts. Try again later.', retryAfterSeconds });
  } else res.status(401).json({ error: 'Incorrect PIN' });
}

// Mounted under /auth.
export const securityRouter = Router();

securityRouter.post('/step-up', authenticate, async (req, res) => {
  const body = z.object({ pin }).strict().safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: 'Invalid request' });
    return;
  }
  const { userId, sessionId } = req.auth!;
  sendPinResult(res, await stepUp(userId, sessionId, body.data.pin));
});

securityRouter.post('/pin/change', authenticate, async (req, res) => {
  const body = z.object({ currentPin: pin, newPin: pin }).strict().safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: 'Invalid request' });
    return;
  }
  const { userId, sessionId } = req.auth!;
  const { currentPin, newPin } = body.data;
  sendPinResult(res, await changePin(userId, sessionId, currentPin, newPin));
});

export const devicesRouter = Router();
devicesRouter.use(authenticate);

devicesRouter.get('/', async (req, res) => {
  res.json(await listDevices(req.auth!.userId, req.auth!.sessionId));
});

devicesRouter.delete('/:id', async (req: Request, res: Response) => {
  const id = z.string().uuid().safeParse(req.params.id);
  const outcome = id.success
    ? await removeDevice(req.auth!.userId, req.auth!.sessionId, id.data)
    : 'not_found';
  if (outcome === 'removed') res.status(204).send();
  else if (outcome === 'current') {
    res.status(409).json({ error: 'Use sign out to remove this device.' });
  } else res.status(404).json({ error: 'Not found' });
});
