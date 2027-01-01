import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { setConsent } from '../account/account.service.js';
import { authenticate } from '../identity/auth.middleware.js';
import { getStatus } from '../kyc/kyc.service.js';
import { split } from './offer.js';
import { balances, lockWallet, transaction } from '../wallet/wallet.service.js';
import { CANCELLABLE, decide, find, move, patientView, type Row } from './applications.js';

const uuid = z.string().uuid();
const error = (res: Response, status: number, message: string) =>
  res.status(status).json({ error: message });

async function own(req: Request): Promise<Row | undefined> {
  const id = uuid.safeParse(req.params.id);
  if (!id.success) return undefined;
  return (await find('a.id = $1 and a.user_id = $2', [id.data, req.auth!.userId]))[0];
}

/** Loads the person's own application, runs the step, and returns the fresh copy. */
function step<T>(
  schema: z.ZodType<T>,
  run: (a: Row, body: T, req: Request) => Promise<[number, string] | null>,
) {
  return async (req: Request, res: Response) => {
    const body = schema.safeParse(req.body);
    if (!body.success) return void error(res, 400, 'Invalid request');
    const application = await own(req);
    if (!application) return void error(res, 404, 'Not found');
    const problem = await run(application, body.data, req);
    if (problem) return void error(res, ...problem);
    res.json(patientView((await own(req))!));
  };
}

const moved = (ok: boolean): [number, string] | null =>
  ok ? null : [409, 'This request has moved on. Refresh and try again.'];

const nothing = z.object({}).strict();

// Mounted under /health.
export const patientRouter = Router();

patientRouter.get('/applications', authenticate, async (req, res) => {
  res.json((await find('a.user_id = $1', [req.auth!.userId])).map(patientView));
});

patientRouter.get('/applications/:id', authenticate, async (req, res) => {
  const application = await own(req);
  if (!application) return void error(res, 404, 'Not found');
  res.json(patientView(application));
});

// Patients cannot create a request: the hospital does, and this finds it by the bill reference.
patientRouter.post('/applications', authenticate, async (req, res) => {
  const body = z
    .object({ hospitalId: uuid, billReference: z.string().trim().min(1).max(60) })
    .safeParse(req.body);
  if (!body.success) return void error(res, 400, 'Invalid request');
  const [found] = await find(
    'a.user_id = $1 and a.hospital_id = $2 and lower(a.bill_reference) = lower($3)',
    [req.auth!.userId, body.data.hospitalId, body.data.billReference],
  );
  if (!found) {
    return void error(res, 404, 'No request for that bill yet. Ask your hospital to create it.');
  }
  res.status(200).json(patientView(found));
});

patientRouter.post(
  '/applications/:id/consent',
  authenticate,
  step(z.object({ granted: z.boolean() }).strict(), async (a, { granted }, req) => {
    const ok = await move(a.id, ['awaiting_patient_consent', 'more_information'], {
      consent_given: granted,
    });
    if (ok && granted) await setConsent(req.auth!.userId, 'bank_transactions', true);
    return moved(ok);
  }),
);

patientRouter.post(
  '/applications/:id/link-profile',
  authenticate,
  step(z.object({ providerId: z.string().optional() }), async (a) => {
    // PLACEHOLDER: Credit profiles (Mono) are not built. No bank data is read, so this must
    // never pass in production.
    if (process.env.NODE_ENV === 'production') {
      return [503, 'Bank connections are not available yet.'];
    }
    if (!a.consent_given) return [400, 'Permission is required.'];
    return moved(await move(a.id, ['awaiting_patient_consent'], { profile_linked: true }));
  }),
);

// PLACEHOLDER system check: it confirms what is required is present and hands over to a person.
// It never approves or declines.
patientRouter.post(
  '/applications/:id/assess',
  authenticate,
  step(nothing, async (a, _body, req) => {
    if ((await getStatus(req.auth!.userId)).access !== 'full') {
      return [403, 'Verify your NIN and BVN first.'];
    }
    if (!a.consent_given) return [400, 'Permission is required.'];
    if (!a.profile_linked) return [400, 'Link your TrustLayer Credit profile first.'];
    // The patient's 30% must be in their wallet. Checked and claimed with the wallet locked, so the
    // same money cannot back two requests.
    const userId = req.auth!.userId;
    return transaction(async (db) => {
      const { contribution } = split(a.total_bill);
      const wallet = await lockWallet(db, userId);
      if (!wallet || (await balances(userId, db)).available < contribution) {
        return [402, `Add your contribution of \u20a6${contribution} to your wallet first.`] as [
          number,
          string,
        ];
      }
      const updated = await db.query(
        `update health_applications set status = 'under_review', review_stage = 'staff',
                patient_note = 'A TrustLayer officer is checking your request.', updated_at = now()
         where id = $1 and status = 'awaiting_patient_consent'`,
        [a.id],
      );
      return moved((updated.rowCount ?? 0) > 0);
    });
  }),
);

patientRouter.post(
  '/applications/:id/info',
  authenticate,
  step(z.object({ text: z.string().trim().min(1).max(2000) }).strict(), async (a, { text }) => {
    const ok = await move(a.id, ['more_information'], {
      status: 'under_review',
      review_stage: 'staff',
      patient_note: 'Thanks. A person is reviewing what you sent.',
    });
    if (ok) await decide(a.id, 'staff', 'patient_information', a.user_id, text);
    return moved(ok);
  }),
);

const expired = (a: Row) => !a.offer || Date.parse(a.offer.expiresAt) < Date.now();

patientRouter.post(
  '/applications/:id/offer',
  authenticate,
  step(z.object({ accept: z.boolean() }).strict(), async (a, { accept }) => {
    if (a.status !== 'approved') return [409, 'There is no offer to answer.'];
    if (accept && expired(a)) return [410, 'This offer has expired.'];
    return moved(
      await move(
        a.id,
        ['approved'],
        accept
          ? { status: 'awaiting_agreement' }
          : { status: 'cancelled', patient_note: 'You declined the offer.' },
      ),
    );
  }),
);

patientRouter.post(
  '/applications/:id/agreement',
  authenticate,
  step(nothing, async (a) => {
    if (a.status !== 'awaiting_agreement') return [409, 'Accept the offer first.'];
    if (expired(a)) return [410, 'This offer has expired.'];
    return moved(
      await move(a.id, ['awaiting_agreement'], {
        status: 'ready_for_settlement',
        patient_note:
          "Your contribution is safe. We are waiting for the lending partner's payment.",
        agreement_accepted_at: new Date(),
      }),
    );
  }),
);

patientRouter.post(
  '/applications/:id/cancel',
  authenticate,
  step(nothing, async (a) =>
    moved(
      await move(a.id, CANCELLABLE, {
        status: 'cancelled',
        review_stage: null,
        patient_note: 'You cancelled this request.',
      }),
    ),
  ),
);
