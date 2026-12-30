import { randomBytes } from 'node:crypto';
import { pool } from '../../db.js';
import { split } from '../health/offer.js';
import { find } from '../health/applications.js';
import { paymentProvider } from './paystack.js';

export class PayError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export type Method = 'card' | 'transfer';

type Row = {
  id: string;
  application_id: string;
  reference: string;
  kind: string;
  amount: number;
  method: Method;
  status: 'pending' | 'confirmed' | 'failed';
  checkout_url: string | null;
  created_at: Date;
  confirmed_at: Date | null;
};

export const paymentView = (p: Row) => ({
  id: p.id,
  reference: p.reference,
  applicationId: p.application_id,
  kind: p.kind,
  amount: p.amount,
  method: p.method,
  status: p.status,
  createdAt: p.created_at.toISOString(),
  confirmedAt: p.confirmed_at?.toISOString() ?? null,
  // Where to send the person to pay, while the payment is still open.
  authorizationUrl: p.status === 'pending' ? p.checkout_url : null,
});

const OWN = `select p.* from payments p
  join health_applications a on a.id = p.application_id where a.user_id = $1`;

export async function listPayments(userId: string) {
  const { rows } = await pool.query<Row>(`${OWN} order by p.created_at desc limit 100`, [userId]);
  return rows.map(paymentView);
}

export async function startDeposit(
  userId: string,
  applicationId: string,
  amount: number,
  method: Method,
) {
  const [a] = await find('a.id = $1 and a.user_id = $2', [applicationId, userId]);
  if (!a) throw new PayError(404, 'Not found');
  if (a.status !== 'awaiting_deposit') throw new PayError(409, 'No deposit is due.');
  if (!a.offer || Date.parse(a.offer.expiresAt) < Date.now()) {
    throw new PayError(410, 'This offer has expired.');
  }
  const due = split(a.total_bill).contribution;
  if (amount !== due) throw new PayError(400, 'The amount does not match your contribution.');

  // A second tap returns the same checkout instead of opening another charge.
  const open = await pool.query<Row>(
    `select * from payments where application_id = $1 and method = $2 and status = 'pending'
       and checkout_url is not null and created_at > now() - interval '30 minutes'
     order by created_at desc limit 1`,
    [a.id, method],
  );
  if (open.rows[0]) return paymentView(open.rows[0]);

  const { rows } = await pool.query<{ subaccount: string | null; email: string | null }>(
    `select h.paystack_subaccount as subaccount, u.email
     from hospitals h, users u where h.id = $1 and u.id = $2`,
    [a.hospital_id, userId],
  );
  const { subaccount, email } = rows[0]!;
  // Never fall back to TrustLayer's own account: the money belongs to the hospital.
  if (!subaccount) throw new PayError(409, 'This hospital cannot receive payments yet.');

  const reference = `TL-DEP-${randomBytes(12).toString('hex')}`;
  const added = await pool.query<Row>(
    `insert into payments (application_id, reference, kind, amount, method)
     values ($1, $2, 'deposit', $3, $4) returning *`,
    [a.id, reference, due, method],
  );
  const checkoutUrl = await paymentProvider.start({
    // Paystack requires an email; phone-only accounts get a reserved, undeliverable one.
    email: email ?? `patient-${userId}@example.com`,
    amount: due * 100,
    reference,
    subaccount,
    channel: method === 'card' ? 'card' : 'bank_transfer',
    applicationId: a.id,
  });
  const saved = await pool.query<Row>(
    'update payments set checkout_url = $2 where id = $1 returning *',
    [added.rows[0]!.id, checkoutUrl],
  );
  return paymentView(saved.rows[0]!);
}

/**
 * Asks Paystack what happened and records it. Used by the webhook and by the app, so what either
 * one says is never trusted on its own. Safe to run any number of times.
 */
export async function settle(reference: string): Promise<void> {
  const known = await pool.query<Row>(
    "select * from payments where reference = $1 and status <> 'confirmed'",
    [reference],
  );
  const payment = known.rows[0];
  if (!payment) return;

  const result = await paymentProvider.verify(reference);
  // Still in progress (or abandoned, which the person may come back to).
  if (!result || !['success', 'failed'].includes(result.status)) return;
  if (result.status === 'failed') {
    await pool.query("update payments set status = 'failed' where id = $1 and status = 'pending'", [
      payment.id,
    ]);
    return;
  }
  if (result.amount !== payment.amount * 100 || result.currency !== 'NGN') {
    await pool.query('update payments set needs_attention = true where id = $1', [payment.id]);
    console.error(`Payment ${reference}: amount or currency does not match`);
    return;
  }

  const db = await pool.connect();
  try {
    await db.query('begin');
    const confirmed = await db.query(
      `update payments set status = 'confirmed', confirmed_at = now()
       where id = $1 and status <> 'confirmed'`,
      [payment.id],
    );
    if (confirmed.rowCount) {
      const moved = await db.query(
        `update health_applications set status = 'ready_for_settlement',
                patient_note = 'Your contribution is confirmed. We are waiting for the lending partner''s payment.',
                updated_at = now()
         where id = $1 and status = 'awaiting_deposit'`,
        [payment.application_id],
      );
      if (!moved.rowCount) {
        await db.query('update payments set needs_attention = true where id = $1', [payment.id]);
        console.error(`Payment ${reference}: received but not expected. Check for a refund.`);
      }
    }
    await db.query('commit');
  } catch (err) {
    await db.query('rollback').catch(() => undefined);
    throw err;
  } finally {
    db.release();
  }
}

export async function getPayment(userId: string, id: string) {
  const read = async () => (await pool.query<Row>(`${OWN} and p.id = $2`, [userId, id])).rows[0];
  const payment = await read();
  if (!payment) throw new PayError(404, 'Not found');
  if (payment.status !== 'pending') return paymentView(payment);
  await settle(payment.reference);
  return paymentView((await read())!);
}
