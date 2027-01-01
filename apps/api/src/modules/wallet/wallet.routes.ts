import express, { Router, type Response } from 'express';
import { z } from 'zod';
import { authenticate } from '../identity/auth.middleware.js';
import { BankUnavailable, validBankSignature } from './bank.js';
import { finishTransfer, receiveCredit } from './settle.js';
import {
  getWallet,
  openWallet,
  reverseWithdrawal,
  WalletError,
  withdraw,
} from './wallet.service.js';

async function run(res: Response, status: number, work: () => Promise<unknown>) {
  try {
    res.status(status).json(await work());
  } catch (err) {
    if (err instanceof WalletError) res.status(err.status).json({ error: err.message });
    else if (err instanceof BankUnavailable) {
      res.status(503).json({ error: 'The bank is not available right now.' });
    } else throw err;
  }
}

// Mounted under /health.
export const walletRouter = Router();

walletRouter.get('/wallet', authenticate, async (req, res) => {
  const wallet = await getWallet(req.auth!.userId);
  if (wallet) res.json(wallet);
  else res.status(404).json({ error: 'You do not have a wallet yet.' });
});

walletRouter.post('/wallet', authenticate, async (req, res) => {
  await run(res, 200, () => openWallet(req.auth!.userId));
});

walletRouter.post('/wallet/withdraw', authenticate, async (req, res) => {
  const body = z
    .object({
      amount: z.number().int().positive(),
      bankCode: z.string().regex(/^\d{3,6}$/),
      accountNumber: z.string().regex(/^\d{10}$/),
    })
    .strict()
    .safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: 'Invalid request' });
    return;
  }
  const { userId, sessionId } = req.auth!;
  const { amount, bankCode, accountNumber } = body.data;
  await run(res, 202, () => withdraw(userId, sessionId, amount, bankCode, accountNumber));
});

const reference = z.string().min(4).max(100);
const event = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('credit'),
    reference,
    accountNumber: z.string().regex(/^\d{10}$/),
    amount: z.number().int().positive(),
    source: z.enum(['customer', 'lender']),
    applicationReference: z.string().max(30).optional(),
  }),
  z.object({
    type: z.literal('transfer'),
    reference,
    status: z.enum(['success', 'failed']),
  }),
]);

// Mounted under /webhooks, before express.json: the signature covers the raw bytes.
export const bankWebhookRouter = Router();

bankWebhookRouter.post('/bank', express.raw({ type: () => true }), async (req, res) => {
  const body = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  if (!validBankSignature(body, req.get('x-bank-signature') ?? '')) {
    res.status(401).end();
    return;
  }
  let data: z.infer<typeof event>;
  try {
    data = event.parse(JSON.parse(body.toString('utf8')));
  } catch {
    res.status(400).end();
    return;
  }
  if (data.type === 'credit') await receiveCredit(data);
  else {
    await finishTransfer(data.reference, data.status === 'success');
    if (data.status === 'failed') await reverseWithdrawal(data.reference);
  }
  res.status(200).end();
});
