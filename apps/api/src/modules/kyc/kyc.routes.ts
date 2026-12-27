import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate } from '../identity/auth.middleware.js';
import { confirmNin, getStatus, KycError, lookupNin, startBvn, verifyBvn } from './kyc.service.js';

const digits = (n: number) => z.string().regex(new RegExp(`^\\d{${n}}$`));

export const kycRouter = Router();
kycRouter.use(authenticate);

// Parses the body, runs the handler with the signed-in user, and turns KycError into JSON.
function handle<T>(schema: z.ZodType<T>, run: (userId: string, body: T) => Promise<unknown>) {
  return async (req: Request, res: Response) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }
    try {
      res.json(await run(req.auth!.userId, parsed.data));
    } catch (err) {
      if (!(err instanceof KycError)) throw err;
      const { status, message, retryAfterSeconds } = err;
      res.status(status).json({ error: message, retryAfterSeconds });
    }
  };
}

kycRouter.get('/', async (req, res) => {
  res.json(await getStatus(req.auth!.userId));
});

kycRouter.post(
  '/nin',
  handle(z.object({ nin: digits(11) }).strict(), (id, b) => lookupNin(id, b.nin)),
);
kycRouter.post(
  '/nin/confirm',
  handle(z.object({ confirmed: z.boolean() }).strict(), (id, b) => confirmNin(id, b.confirmed)),
);
kycRouter.post(
  '/bvn',
  handle(z.object({ bvn: digits(11) }).strict(), (id, b) => startBvn(id, b.bvn)),
);
kycRouter.post(
  '/bvn/verify',
  handle(z.object({ code: digits(6) }).strict(), (id, b) => verifyBvn(id, b.code)),
);
