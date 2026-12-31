import { randomBytes } from 'node:crypto';
import { pool } from '../../db.js';
import { split } from '../health/offer.js';
import { bank } from './bank.js';
import { addEntry, balances, lockWallet, transaction, WalletError } from './wallet.service.js';

const WAITING_NOTE = "Your contribution is safe. We are waiting for the lending partner's payment.";

/** Pays the hospital the full bill from the wallet, once the lender's share is in it. */
export async function settleHospital(applicationId: string): Promise<void> {
  const plan = await transaction(async (db) => {
    const owner = await db.query<{ user_id: string }>(
      'select user_id from health_applications where id = $1',
      [applicationId],
    );
    const userId = owner.rows[0]?.user_id;
    const wallet = userId ? await lockWallet(db, userId) : undefined;
    const { rows } = await db.query<{
      reference: string;
      total_bill: number;
      status: string;
      bank_code: string | null;
      account: string | null;
      funded: boolean;
    }>(
      `select a.reference, a.total_bill, a.status, h.settlement_bank_code as bank_code,
              h.settlement_account as account,
              exists (select 1 from wallet_entries e where e.application_id = a.id
                        and e.kind = 'lender_credit') as funded
       from health_applications a join hospitals h on h.id = a.hospital_id
       where a.id = $1 for update of a`,
      [applicationId],
    );
    const a = rows[0];
    if (!a || !wallet || a.status !== 'ready_for_settlement' || !a.funded) {
      throw new WalletError(409, 'This request is not ready to be paid.');
    }
    if (!a.bank_code || !a.account) {
      throw new WalletError(409, 'The hospital has no settlement account.');
    }
    if ((await balances(userId!, db)).balance < a.total_bill) {
      throw new WalletError(409, 'The wallet does not hold the full bill.');
    }
    const reference = `TL-SET-${a.reference}-${randomBytes(4).toString('hex')}`;
    await addEntry(db, userId!, -a.total_bill, 'settlement', reference, applicationId);
    await db.query(
      `update health_applications set status = 'settlement_processing', settlement_reference = $2,
              patient_note = 'We are paying your hospital.', updated_at = now()
       where id = $1`,
      [applicationId, reference],
    );
    return {
      reference,
      fromAccount: wallet.account_number,
      toBankCode: a.bank_code,
      toAccount: a.account,
      amount: a.total_bill,
    };
  });

  let status: 'success' | 'pending' | 'failed';
  try {
    status = await bank.transfer(plan);
  } catch (err) {
    // Unknown outcome: stays "processing" until the bank's transfer event. Never send again.
    console.error(`Transfer ${plan.reference} has no answer:`, (err as Error).message);
    return;
  }
  if (status !== 'pending') await finishTransfer(plan.reference, status === 'success');
}

/** Records how a hospital transfer ended. Safe to repeat. */
export async function finishTransfer(reference: string, succeeded: boolean) {
  await transaction(async (db) => {
    const { rows } = await db.query<{ id: string; user_id: string; total_bill: number }>(
      `select id, user_id, total_bill from health_applications
       where settlement_reference = $1 and status = 'settlement_processing' for update`,
      [reference],
    );
    const a = rows[0];
    if (!a) return;
    if (succeeded) {
      await db.query(
        `update health_applications set status = 'settled', settled_at = now(),
                patient_note = 'Your hospital has been paid.', updated_at = now()
         where id = $1`,
        [a.id],
      );
      return;
    }
    await addEntry(db, a.user_id, a.total_bill, 'reversal', `REV-${reference}`, a.id);
    await db.query(
      `update health_applications set status = 'ready_for_settlement', patient_note = $2,
              updated_at = now() where id = $1`,
      [a.id, WAITING_NOTE],
    );
  });
}

export type Credit = {
  reference: string;
  accountNumber: string;
  amount: number;
  source: 'customer' | 'lender';
  applicationReference?: string | undefined;
};

/** Money reported by the bank. A lender payment that matches a signed request pays the hospital. */
export async function receiveCredit(credit: Credit): Promise<void> {
  const ready = await transaction(async (db) => {
    const owner = await db.query<{ user_id: string }>(
      'select user_id from wallets where account_number = $1 for update',
      [credit.accountNumber],
    );
    const userId = owner.rows[0]?.user_id;
    if (!userId) {
      console.error(`Credit ${credit.reference}: unknown wallet`);
      return null;
    }
    if (credit.source === 'customer') {
      await addEntry(db, userId, credit.amount, 'customer_credit', credit.reference);
      return null;
    }
    const { rows } = await db.query<{ id: string; total_bill: number }>(
      `select a.id, a.total_bill from health_applications a
       where a.reference = $1 and a.user_id = $2 and a.status = 'ready_for_settlement'
         and not exists (select 1 from wallet_entries e where e.application_id = a.id
                           and e.kind = 'lender_credit') for update`,
      [credit.applicationReference ?? '', userId],
    );
    const a = rows[0];
    if (!a || credit.amount !== split(a.total_bill).financed) {
      await addEntry(db, userId, credit.amount, 'unmatched_credit', credit.reference);
      console.error(`Credit ${credit.reference}: lender payment does not match a request`);
      return null;
    }
    await addEntry(db, userId, credit.amount, 'lender_credit', credit.reference, a.id);
    return a.id;
  });
  // Also runs when the bank repeats an event, in case the first attempt stopped here.
  const id = ready ?? (await fundedAndWaiting(credit.reference));
  if (!id) return;
  try {
    await settleHospital(id);
  } catch (err) {
    if (!(err instanceof WalletError)) throw err;
    console.error(`Request ${id} is funded but not paid: ${err.message}`);
  }
}

async function fundedAndWaiting(reference: string) {
  const { rows } = await pool.query<{ id: string }>(
    `select a.id from wallet_entries e join health_applications a on a.id = e.application_id
     where e.reference = $1 and e.kind = 'lender_credit' and a.status = 'ready_for_settlement'
       and a.settlement_reference is null`,
    [reference],
  );
  return rows[0]?.id;
}
