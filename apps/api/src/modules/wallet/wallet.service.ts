import { randomBytes } from 'node:crypto';
import type { PoolClient } from 'pg';
import { pool } from '../../db.js';
import { config } from '../../config.js';
import { split } from '../health/offer.js';
import { getStatus } from '../kyc/kyc.service.js';
import { bank } from './bank.js';

export class WalletError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function transaction<T>(work: (db: PoolClient) => Promise<T>): Promise<T> {
  const db = await pool.connect();
  try {
    await db.query('begin');
    const result = await work(db);
    await db.query('commit');
    return result;
  } catch (err) {
    await db.query('rollback').catch(() => undefined);
    throw err;
  } finally {
    db.release();
  }
}

/** Every change to a wallet starts by locking it, so balances cannot be spent twice. */
export const lockWallet = async (db: PoolClient, userId: string) =>
  (
    await db.query<{ account_number: string; bank_name: string }>(
      'select account_number, bank_name from wallets where user_id = $1 for update',
      [userId],
    )
  ).rows[0];

export const addEntry = (
  db: PoolClient,
  userId: string,
  amount: number,
  kind: string,
  reference: string,
  applicationId: string | null = null,
) =>
  db.query(
    `insert into wallet_entries (user_id, amount, kind, reference, application_id)
     values ($1, $2, $3, $4, $5) on conflict (reference) do nothing`,
    [userId, amount, kind, reference, applicationId],
  );

/**
 * balance is everything in the account. held is the contribution promised to open requests, so a
 * declined or cancelled request frees it by itself. Lender and unmatched money is never the
 * patient's to withdraw.
 */
export async function balances(userId: string, db: PoolClient | typeof pool = pool) {
  const money = await db.query<{ balance: number; reserved: number }>(
    `select coalesce(sum(e.amount), 0)::int as balance,
            coalesce(sum(e.amount) filter (where e.kind = 'unmatched_credit'
              or (e.kind = 'lender_credit' and a.status = 'ready_for_settlement')), 0)::int
              as reserved
     from wallet_entries e left join health_applications a on a.id = e.application_id
     where e.user_id = $1`,
    [userId],
  );
  const open = await db.query<{ total_bill: number }>(
    `select total_bill from health_applications where user_id = $1 and status in
       ('under_review','more_information','approved','awaiting_agreement','ready_for_settlement')`,
    [userId],
  );
  const held = open.rows.reduce((sum, r) => sum + split(r.total_bill).contribution, 0);
  const { balance, reserved } = money.rows[0]!;
  return { balance, held, available: Math.max(0, balance - held - reserved) };
}

export async function getWallet(userId: string) {
  const { rows } = await pool.query<{ accountNumber: string; bankName: string }>(
    `select account_number as "accountNumber", bank_name as "bankName"
     from wallets where user_id = $1`,
    [userId],
  );
  return rows[0] ? { ...rows[0], ...(await balances(userId)) } : null;
}

export async function openWallet(userId: string) {
  const existing = await getWallet(userId);
  if (existing) return existing;
  if ((await getStatus(userId)).access !== 'full') {
    throw new WalletError(403, 'Verify your NIN and BVN first.');
  }
  const account = await bank.createAccount(userId);
  await pool.query(
    `insert into wallets (user_id, account_number, bank_name) values ($1, $2, $3)
     on conflict (user_id) do nothing`,
    [userId, account.accountNumber, account.bankName],
  );
  return (await getWallet(userId))!;
}

/** True only if the session confirmed the PIN in the last few minutes. */
async function steppedUp(sessionId: string) {
  const found = await pool.query(
    'select 1 from sessions where id = $1 and stepped_up_at > now() - make_interval(mins => $2)',
    [sessionId, config.stepUpTtlMinutes],
  );
  return (found.rowCount ?? 0) > 0;
}

export async function withdraw(
  userId: string,
  sessionId: string,
  amount: number,
  bankCode: string,
  accountNumber: string,
) {
  if (!(await steppedUp(sessionId))) throw new WalletError(403, 'Confirm your PIN to continue.');

  // Money only goes to an account in the patient's own verified name.
  const person = await pool.query<{ first: string; last: string }>(
    'select first_name as first, last_name as last from identity_checks where user_id = $1',
    [userId],
  );
  const holder = (await bank.resolveAccount(bankCode, accountNumber))?.toLocaleLowerCase();
  const { first, last } = person.rows[0] ?? {};
  const words = holder?.split(/\s+/) ?? [];
  if (
    !first ||
    !last ||
    !words.includes(first.toLocaleLowerCase()) ||
    !words.includes(last.toLocaleLowerCase())
  ) {
    throw new WalletError(400, 'Use a bank account in your own name.');
  }

  const reference = `TL-WD-${randomBytes(12).toString('hex')}`;
  const fromAccount = await transaction(async (db) => {
    const wallet = await lockWallet(db, userId);
    if (!wallet) throw new WalletError(404, 'You do not have a wallet yet.');
    if (amount > (await balances(userId, db)).available) {
      throw new WalletError(409, 'That is more than you can withdraw.');
    }
    await addEntry(db, userId, -amount, 'withdrawal', reference);
    return wallet.account_number;
  });

  // Taken from the balance first; put back only if the bank says it failed. If the bank does not
  // answer, its transfer event settles the question.
  const status = await bank.transfer({
    reference,
    fromAccount,
    toBankCode: bankCode,
    toAccount: accountNumber,
    amount,
  });
  if (status === 'failed') await reverseWithdrawal(reference);
  return { reference, status };
}

export async function reverseWithdrawal(reference: string) {
  await pool.query(
    `insert into wallet_entries (user_id, amount, kind, reference)
     select user_id, -amount, 'reversal', 'REV-' || reference from wallet_entries
     where reference = $1 and kind = 'withdrawal'
     on conflict (reference) do nothing`,
    [reference],
  );
}
