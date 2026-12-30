import { createHash, timingSafeEqual } from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { decide, find, move, type Row } from './applications.js';
import { makeOffer, split } from './offer.js';
import {
  awaitingCheck,
  checkSettlement,
  recordLenderPayment,
  SettlementError,
} from './settlement.js';

// TEMPORARY, until the admin and lender portals have accounts: one secret key per party.
// Unset or short keys switch the route off.
function requireKey(name: 'REVIEW_API_KEY' | 'LENDER_API_KEY') {
  return (req: Request, res: Response, next: NextFunction) => {
    const expected = process.env[name] ?? '';
    const digest = (v: string) => createHash('sha256').update(v).digest();
    if (expected.length < 32) return void res.status(404).json({ error: 'Not found' });
    if (!timingSafeEqual(digest(req.get('x-api-key') ?? ''), digest(expected))) {
      return void res.status(401).json({ error: 'Unauthorized' });
    }
    next();
  };
}

const uuid = z.string().uuid();
const person = z.string().trim().min(2).max(100);
const note = z.string().trim().max(1000).optional();

const waiting = (stage: 'staff' | 'lender') =>
  find("a.status = 'under_review' and a.review_stage = $1", [stage]);

const summary = (a: Row) => ({
  id: a.id,
  reference: a.reference,
  hospital: a.hospital_name,
  treatmentCategory: a.treatment_category,
  totalBill: a.total_bill,
  ...split(a.total_bill),
  updatedAt: a.updated_at.toISOString(),
});

async function atStage(req: Request, stage: 'staff' | 'lender') {
  const id = uuid.safeParse(req.params.id);
  if (!id.success) return undefined;
  return (await waiting(stage)).find((a) => a.id === id.data);
}

const gone = (res: Response) =>
  res.status(409).json({ error: 'This request is not waiting for this decision.' });
const invalid = (res: Response) => res.status(400).json({ error: 'Invalid request' });
const DECLINED = 'We cannot offer financing for this request.';

async function step(res: Response, id: string | undefined, work: (id: string) => Promise<unknown>) {
  const parsed = uuid.safeParse(id);
  if (!parsed.success) return void res.status(404).json({ error: 'Not found' });
  try {
    await work(parsed.data);
    res.status(204).send();
  } catch (err) {
    if (!(err instanceof SettlementError)) throw err;
    res.status(err.status).json({ error: err.message });
  }
}

export const staffReviewRouter = Router();
staffReviewRouter.use(requireKey('REVIEW_API_KEY'));

staffReviewRouter.get('/applications', async (_req, res) => {
  res.json((await waiting('staff')).map(summary));
});

staffReviewRouter.post('/applications/:id/decision', async (req, res) => {
  const body = z
    .object({
      decision: z.enum(['forward', 'more_information', 'decline']),
      reviewer: person,
      note,
    })
    .strict()
    .safeParse(req.body);
  if (!body.success) return void invalid(res);
  const { decision, reviewer } = body.data;
  if (decision === 'more_information' && !body.data.note) return void invalid(res);
  const a = await atStage(req, 'staff');
  if (!a) return void gone(res);

  const values = {
    forward: { review_stage: 'lender', patient_note: 'Your request is with our lending partner.' },
    // This note is written to the patient.
    more_information: {
      status: 'more_information',
      review_stage: null,
      patient_note: body.data.note ?? '',
    },
    decline: { status: 'declined', review_stage: null, patient_note: DECLINED },
  }[decision];
  if (!(await move(a.id, ['under_review'], values, "and review_stage = 'staff'"))) {
    return void gone(res);
  }
  await decide(a.id, 'staff', decision, reviewer, body.data.note ?? null);
  res.status(204).send();
});

// Operations checks that the deposit and the lender's payment both reached the hospital.
staffReviewRouter.get('/settlements', async (_req, res) => {
  res.json(await awaitingCheck());
});

staffReviewRouter.post('/applications/:id/settlement', async (req, res) => {
  const body = z.object({ reviewer: person, received: z.boolean() }).strict().safeParse(req.body);
  if (!body.success) return void invalid(res);
  const { reviewer, received } = body.data;
  await step(res, String(req.params.id), (id) => checkSettlement(id, reviewer, received));
});

export const lenderReviewRouter = Router();
lenderReviewRouter.use(requireKey('LENDER_API_KEY'));

lenderReviewRouter.get('/applications', async (_req, res) => {
  res.json((await waiting('lender')).map(summary));
});

lenderReviewRouter.post('/applications/:id/decision', async (req, res) => {
  const body = z
    .discriminatedUnion('decision', [
      z.object({
        decision: z.literal('authorise'),
        officer: person,
        fee: z.number().int().min(0),
        months: z.number().int().min(3).max(6),
        note,
      }),
      z.object({ decision: z.literal('decline'), officer: person, note }),
    ])
    .safeParse(req.body);
  if (!body.success) return void invalid(res);
  const a = await atStage(req, 'lender');
  if (!a) return void gone(res);
  const data = body.data;
  // A fee larger than the amount lent is almost certainly a typing mistake.
  if (data.decision === 'authorise' && data.fee > split(a.total_bill).financed) {
    return void invalid(res);
  }

  const values =
    data.decision === 'authorise'
      ? {
          status: 'approved',
          review_stage: null,
          patient_note: null,
          offer: JSON.stringify(makeOffer(a.total_bill, data.fee, data.months)),
        }
      : { status: 'declined', review_stage: null, patient_note: DECLINED };
  if (!(await move(a.id, ['under_review'], values, "and review_stage = 'lender'"))) {
    return void gone(res);
  }
  await decide(a.id, 'lender', data.decision, data.officer, data.note ?? null);
  res.status(204).send();
});

lenderReviewRouter.post('/applications/:id/payment', async (req, res) => {
  const body = z
    .object({
      officer: person,
      amount: z.number().int().positive(),
      bankReference: z.string().trim().min(4).max(80),
    })
    .strict()
    .safeParse(req.body);
  if (!body.success) return void invalid(res);
  const { officer, amount, bankReference } = body.data;
  await step(res, String(req.params.id), (id) =>
    recordLenderPayment(id, amount, bankReference, officer),
  );
});
