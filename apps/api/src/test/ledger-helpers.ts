import type { PoolClient } from 'pg';
import { pool } from '../db.js';

// TRUNCATE is not blocked by the append-only triggers, so tests can start from an empty ledger.
// (In production the API's database role must not be allowed to truncate. See docs/ledger.md.)
export async function resetLedger() {
  await pool.query('truncate ledger.entries, ledger.journals, ledger.accounts');
}

export async function closePool() {
  await pool.end();
}

// Runs raw SQL in a transaction and returns the database's error message, or null on success.
// Used to prove that the DATABASE refuses bad data, whatever the application code does.
export async function attempt(work: (c: PoolClient) => Promise<void>): Promise<string | null> {
  const c = await pool.connect();
  try {
    await c.query('begin');
    await work(c);
    await c.query('commit'); // the balance rules are checked here
    return null;
  } catch (err) {
    await c.query('rollback').catch(() => undefined);
    return (err as Error).message;
  } finally {
    c.release();
  }
}

let counter = 0;
export const nextKey = (prefix = 'k') => `${prefix}-${Date.now()}-${++counter}`;

export async function rawJournal(
  c: PoolClient,
  entries: Array<{
    account: string;
    direction: string;
    amount: number | string;
    currency?: string;
  }>,
  opts: { key?: string; reverses?: string } = {},
): Promise<string> {
  const j = await c.query<{ id: string }>(
    `insert into ledger.journals (idempotency_key, payload_hash, event_type, reverses_id)
     values ($1, 'test', 'TEST', $2) returning id`,
    [opts.key ?? nextKey('raw'), opts.reverses ?? null],
  );
  const id = j.rows[0]!.id;
  for (const e of entries) {
    await c.query(
      `insert into ledger.entries (journal_id, account_id, direction, amount, currency)
       values ($1, $2, $3, $4, $5)`,
      [id, e.account, e.direction, e.amount, e.currency ?? 'NGN'],
    );
  }
  return id;
}
