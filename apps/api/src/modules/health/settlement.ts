import type { PoolClient } from 'pg';
import { pool } from '../../db.js';
import { split } from './offer.js';

export class SettlementError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const NOT_WAITING = 'This request is not waiting for this step.';

/** Runs one step with the application row locked, so two people cannot both act on it. */
async function locked<T>(
  id: string,
  expected: string,
  work: (db: PoolClient, totalBill: number) => Promise<T>,
) {
  const db = await pool.connect();
  try {
    await db.query('begin');
    const { rows } = await db.query<{ status: string; total_bill: number }>(
      'select status, total_bill from health_applications where id = $1 for update',
      [id],
    );
    if (rows[0]?.status !== expected) throw new SettlementError(409, NOT_WAITING);
    const result = await work(db, rows[0].total_bill);
    await db.query('commit');
    return result;
  } catch (err) {
    await db.query('rollback').catch(() => undefined);
    if ((err as { code?: string }).code === '23505') {
      throw new SettlementError(409, 'That bank reference has already been used.');
    }
    throw err;
  } finally {
    db.release();
  }
}

const setStatus = (db: PoolClient, id: string, status: string, note: string, settled = false) =>
  db.query(
    `update health_applications set status = $2, patient_note = $3, updated_at = now(),
            settled_at = case when $4 then now() else settled_at end
     where id = $1`,
    [id, status, note, settled],
  );

export const recordLenderPayment = (
  id: string,
  amount: number,
  bankReference: string,
  officer: string,
) =>
  locked(id, 'ready_for_settlement', async (db, totalBill) => {
    if (amount !== split(totalBill).financed) {
      throw new SettlementError(400, 'The amount must be the financed amount, in full.');
    }
    await db.query(
      `insert into lender_payments (application_id, amount, bank_reference, recorded_by)
       values ($1, $2, $3, $4)`,
      [id, amount, bankReference, officer],
    );
    await setStatus(
      db,
      id,
      'settlement_processing',
      'We are checking the payment to your hospital.',
    );
  });

/** Operations has seen both payments in the hospital's account, or has not. */
export const checkSettlement = (id: string, officer: string, received: boolean) =>
  locked(id, 'settlement_processing', async (db) => {
    const problem = await db.query(
      'select 1 from payments where application_id = $1 and needs_attention',
      [id],
    );
    if (received && problem.rowCount) {
      throw new SettlementError(409, 'Resolve the flagged patient payment first.');
    }
    const checked = await db.query<{ recorded_by: string }>(
      `update lender_payments set status = $2, checked_by = $3, checked_at = now()
       where application_id = $1 and status = 'recorded' returning recorded_by`,
      [id, received ? 'confirmed' : 'rejected', officer],
    );
    if (checked.rows[0]?.recorded_by.toLowerCase() === officer.toLowerCase()) {
      throw new SettlementError(409, 'A second person must check this payment.');
    }
    if (received) {
      await setStatus(db, id, 'settled', 'Your hospital has been paid.', true);
    } else {
      await setStatus(
        db,
        id,
        'ready_for_settlement',
        "Your contribution is confirmed. We are waiting for the lending partner's payment.",
      );
    }
  });

export async function awaitingCheck() {
  const { rows } = await pool.query(
    `select a.id, a.reference, h.name as hospital, a.total_bill as "totalBill",
            (select p.amount from payments p where p.application_id = a.id
               and p.status = 'confirmed' and not p.needs_attention limit 1) as deposit,
            l.amount as "lenderAmount", l.bank_reference as "bankReference",
            l.recorded_by as "recordedBy"
     from health_applications a
     join hospitals h on h.id = a.hospital_id
     join lender_payments l on l.application_id = a.id and l.status = 'recorded'
     where a.status = 'settlement_processing' order by l.recorded_at`,
  );
  return rows;
}
