import express, { Router, type Response } from 'express';
import { z } from 'zod';
import { authenticate } from '../identity/auth.middleware.js';
import { getPayment, listPayments, PayError, settle, startDeposit } from './deposit.service.js';
import { PaymentsUnavailable, validSignature } from './paystack.js';

async function run(res: Response, status: number, work: () => Promise<unknown>) {
  try {
    res.status(status).json(await work());
  } catch (err) {
    if (err instanceof PayError) {
      res.status(err.status).json({ error: err.message });
    } else if (err instanceof PaymentsUnavailable) {
      console.error(err.message);
      res
        .status(503)
        .json({ error: 'Payments are not available right now. You were not charged.' });
    } else throw err;
  }
}

// Mounted under /health. Instalments are not collected yet, so only deposits are accepted.
export const paymentsRouter = Router();

paymentsRouter.post('/payments', authenticate, async (req, res) => {
  const body = z
    .object({
      applicationId: z.string().uuid(),
      kind: z.literal('deposit'),
      amount: z.number().int().positive(),
      method: z.enum(['card', 'transfer']),
    })
    .strict()
    .safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: 'Invalid request' });
    return;
  }
  const { applicationId, amount, method } = body.data;
  await run(res, 201, () => startDeposit(req.auth!.userId, applicationId, amount, method));
});

paymentsRouter.get('/payments', authenticate, async (req, res) => {
  res.json(await listPayments(req.auth!.userId));
});

paymentsRouter.get('/payments/:id', authenticate, async (req, res) => {
  const id = z.string().uuid().safeParse(req.params.id);
  if (!id.success) {
    res.status(404).json({ error: 'Not found' });
    return;
  }
  await run(res, 200, () => getPayment(req.auth!.userId, id.data));
});

// Must be mounted before express.json: the signature covers the raw bytes.
export const webhookRouter = Router();

webhookRouter.post('/paystack', express.raw({ type: () => true }), async (req, res) => {
  const body = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  if (!validSignature(body, req.get('x-paystack-signature') ?? '')) {
    res.status(401).end();
    return;
  }
  let reference: unknown;
  try {
    reference = (JSON.parse(body.toString('utf8')) as { data?: { reference?: unknown } }).data
      ?.reference;
  } catch {
    res.status(400).end();
    return;
  }
  // If Paystack cannot be asked just now, a non-200 answer makes it send the event again.
  if (typeof reference === 'string') {
    try {
      await settle(reference);
    } catch (err) {
      console.error('Webhook not processed:', (err as Error).message);
      res.status(500).end();
      return;
    }
  }
  res.status(200).end();
});
