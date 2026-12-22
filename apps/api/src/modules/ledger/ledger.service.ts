import { createHash } from 'node:crypto';
import type { PoolClient } from 'pg';
import { pool } from '../../db.js';
import { defaultNormalSide, SYSTEM_ACCOUNTS, type AccountType, type NormalSide } from './chart.js';
import { LedgerError } from './errors.js';
import { parseKobo, type Kobo, type MoneyInput } from './money.js';

export type Direction = 'D' | 'C';

export type Account = {
  id: string;
  code: string;
  name: string | null;
  type: AccountType;
  normalSide: NormalSide;
  currency: string;
  ownerType: string | null;
  ownerId: string | null;
  closedAt: Date | null;
};

export type Entry = {
  id: string;
  accountId: string;
  direction: Direction;
  amount: Kobo;
  currency: string;
};

export type Journal = {
  id: string;
  idempotencyKey: string;
  eventType: string;
  description: string | null;
  referenceType: string | null;
  referenceId: string | null;
  providerRef: string | null;
  reversesId: string | null;
  effectiveAt: Date;
  createdBy: string | null;
  createdAt: Date;
  entries: Entry[];
};

export type Balance = {
  accountId: string;
  code: string;
  currency: string;
  debits: Kobo;
  credits: Kobo;
  /** Positive when the account holds its normal side (a cash pool holds a debit balance). */
  balance: Kobo;
};

export type EntryInput = { accountId: string; direction: Direction; amount: MoneyInput };

export type PostInput = {
  /** The same key always returns the same journal, so retries and webhooks cannot double-post. */
  idempotencyKey: string;
  eventType: string;
  description?: string;
  referenceType?: string;
  referenceId?: string;
  providerRef?: string;
  createdBy?: string;
  effectiveAt?: Date;
  entries: EntryInput[];
};

export type PostResult = { journal: Journal; replayed: boolean };

/** Pass a client to post inside the caller's own transaction (for example with a status change). */
export type Options = { client?: PoolClient };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Db = { query: PoolClient['query'] };

// ---------------------------------------------------------------- accounts

type AccountRow = {
  id: string;
  code: string;
  name: string | null;
  type: AccountType;
  normal_side: NormalSide;
  currency: string;
  owner_type: string | null;
  owner_id: string | null;
  closed_at: Date | null;
};

const toAccount = (r: AccountRow): Account => ({
  id: r.id,
  code: r.code,
  name: r.name,
  type: r.type,
  normalSide: r.normal_side,
  currency: r.currency,
  ownerType: r.owner_type,
  ownerId: r.owner_id,
  closedAt: r.closed_at,
});

export type OpenAccountInput = {
  code: string;
  type: AccountType;
  /** Defaults from the type. Set it for contra accounts such as ECL_ALLOWANCE. */
  normalSide?: NormalSide;
  currency?: string;
  name?: string;
  ownerType?: string;
  ownerId?: string;
};

/** Returns the account, creating it the first time. Safe to call repeatedly. */
export async function openAccount(input: OpenAccountInput, opts: Options = {}): Promise<Account> {
  const db: Db = opts.client ?? pool;
  if (Boolean(input.ownerType) !== Boolean(input.ownerId)) {
    throw new LedgerError('INVALID_INPUT', 'ownerType and ownerId must be given together');
  }
  if (input.ownerId && !UUID.test(input.ownerId)) {
    throw new LedgerError('INVALID_INPUT', 'ownerId must be a UUID');
  }
  const currency = input.currency ?? 'NGN';
  const normalSide = input.normalSide ?? defaultNormalSide(input.type);

  const find = () =>
    db.query<AccountRow>(
      `select * from ledger.accounts
       where code = $1 and currency = $2
         and coalesce(owner_type, '') = coalesce($3::text, '')
         and coalesce(owner_id, '00000000-0000-0000-0000-000000000000'::uuid)
             = coalesce($4::uuid, '00000000-0000-0000-0000-000000000000'::uuid)`,
      [input.code, currency, input.ownerType ?? null, input.ownerId ?? null],
    );

  const existing = (await find()).rows[0];
  if (existing) return toAccount(existing);

  await db.query(
    `insert into ledger.accounts (code, name, type, normal_side, currency, owner_type, owner_id)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict do nothing`,
    [
      input.code,
      input.name ?? null,
      input.type,
      normalSide,
      currency,
      input.ownerType ?? null,
      input.ownerId ?? null,
    ],
  );
  const created = (await find()).rows[0];
  if (!created) throw new Error('Could not open ledger account');
  return toAccount(created);
}

/** Opens the company's standard accounts (see chart.ts) and returns them by code. */
export async function ensureSystemAccounts(
  currency = 'NGN',
  opts: Options = {},
): Promise<Record<string, Account>> {
  const accounts: Record<string, Account> = {};
  for (const spec of SYSTEM_ACCOUNTS) {
    accounts[spec.code] = await openAccount(
      { code: spec.code, type: spec.type, normalSide: spec.normalSide, name: spec.name, currency },
      opts,
    );
  }
  return accounts;
}

export async function closeAccount(accountId: string, opts: Options = {}): Promise<void> {
  const db: Db = opts.client ?? pool;
  await db.query(
    'update ledger.accounts set closed_at = now() where id = $1 and closed_at is null',
    [accountId],
  );
}

// ---------------------------------------------------------------- posting

function normalise(entries: EntryInput[]) {
  if (!Array.isArray(entries) || entries.length < 2) {
    throw new LedgerError('INVALID_INPUT', 'a journal needs at least two entries');
  }
  return entries.map((e, i) => {
    if (e.direction !== 'D' && e.direction !== 'C') {
      throw new LedgerError('INVALID_INPUT', `entry ${i + 1}: direction must be D or C`);
    }
    if (!UUID.test(e.accountId)) {
      throw new LedgerError('INVALID_INPUT', `entry ${i + 1}: accountId must be a UUID`);
    }
    return {
      accountId: e.accountId,
      direction: e.direction,
      amount: parseKobo(e.amount, `entry ${i + 1} amount`),
    };
  });
}

function payloadHash(
  input: PostInput,
  reversesId: string | null,
  entries: ReturnType<typeof normalise>,
) {
  const sorted = [...entries].map((e) => `${e.accountId}|${e.direction}|${e.amount}`).sort();
  return createHash('sha256')
    .update(
      JSON.stringify([
        input.eventType,
        input.referenceType ?? null,
        input.referenceId ?? null,
        input.providerRef ?? null,
        reversesId,
        sorted,
      ]),
    )
    .digest('hex');
}

type JournalRow = {
  id: string;
  idempotency_key: string;
  payload_hash: string;
  event_type: string;
  description: string | null;
  reference_type: string | null;
  reference_id: string | null;
  provider_ref: string | null;
  reverses_id: string | null;
  effective_at: Date;
  created_by: string | null;
  created_at: Date;
};

async function loadJournal(db: Db, where: 'id' | 'idempotency_key', value: string) {
  const j = (
    await db.query<JournalRow>(`select * from ledger.journals where ${where} = $1`, [value])
  ).rows[0];
  if (!j) return null;
  const entries = (
    await db.query<{
      id: string;
      account_id: string;
      direction: Direction;
      amount: string;
      currency: string;
    }>(
      'select id, account_id, direction, amount::text, currency from ledger.entries where journal_id = $1 order by id',
      [j.id],
    )
  ).rows;
  const journal: Journal = {
    id: j.id,
    idempotencyKey: j.idempotency_key,
    eventType: j.event_type,
    description: j.description,
    referenceType: j.reference_type,
    referenceId: j.reference_id,
    providerRef: j.provider_ref,
    reversesId: j.reverses_id,
    effectiveAt: j.effective_at,
    createdBy: j.created_by,
    createdAt: j.created_at,
    entries: entries.map((e) => ({
      id: e.id,
      accountId: e.account_id,
      direction: e.direction,
      amount: BigInt(e.amount),
      currency: e.currency,
    })),
  };
  return { journal, payloadHash: j.payload_hash };
}

async function postWith(
  client: PoolClient,
  input: PostInput,
  reversesId: string | null,
): Promise<PostResult> {
  if (!input.idempotencyKey?.trim()) {
    throw new LedgerError('INVALID_INPUT', 'idempotencyKey is required');
  }
  if (!input.eventType?.trim()) throw new LedgerError('INVALID_INPUT', 'eventType is required');
  const entries = normalise(input.entries);

  const ids = [...new Set(entries.map((e) => e.accountId))];
  const found = (
    await client.query<{ id: string; currency: string; closed_at: Date | null }>(
      'select id, currency, closed_at from ledger.accounts where id = any($1::uuid[])',
      [ids],
    )
  ).rows;
  const byId = new Map(found.map((a) => [a.id, a]));
  for (const id of ids) {
    const account = byId.get(id);
    if (!account) throw new LedgerError('ACCOUNT_NOT_FOUND', `ledger account ${id} does not exist`);
    if (account.closed_at)
      throw new LedgerError('ACCOUNT_CLOSED', `ledger account ${id} is closed`);
  }
  const currencies = new Set(found.map((a) => a.currency));
  if (currencies.size > 1) {
    throw new LedgerError('MIXED_CURRENCY', 'a journal must use a single currency');
  }
  const currency = [...currencies][0] as string;

  let debits = 0n;
  let credits = 0n;
  for (const e of entries) {
    if (e.direction === 'D') debits += e.amount;
    else credits += e.amount;
  }
  if (debits !== credits) {
    throw new LedgerError('UNBALANCED', `debits (${debits}) must equal credits (${credits})`);
  }

  const hash = payloadHash(input, reversesId, entries);
  const inserted = await client.query<{ id: string }>(
    `insert into ledger.journals
       (idempotency_key, payload_hash, event_type, description, reference_type, reference_id,
        provider_ref, reverses_id, effective_at, created_by)
     values ($1, $2, $3, $4, $5, $6, $7, $8, coalesce($9, now()), $10)
     on conflict (idempotency_key) do nothing
     returning id`,
    [
      input.idempotencyKey,
      hash,
      input.eventType,
      input.description ?? null,
      input.referenceType ?? null,
      input.referenceId ?? null,
      input.providerRef ?? null,
      reversesId,
      input.effectiveAt ?? null,
      input.createdBy ?? null,
    ],
  );

  const created = inserted.rows[0];
  if (!created) {
    // The key was used before. The same request is a safe replay; a different one is a bug.
    const existing = await loadJournal(client, 'idempotency_key', input.idempotencyKey);
    if (!existing) throw new Error('Idempotency key vanished');
    if (existing.payloadHash !== hash) {
      throw new LedgerError(
        'IDEMPOTENCY_CONFLICT',
        `idempotency key "${input.idempotencyKey}" was already used for a different journal`,
      );
    }
    return { journal: existing.journal, replayed: true };
  }

  await client.query(
    `insert into ledger.entries (journal_id, account_id, direction, amount, currency)
     select $1, t.account_id, t.direction, t.amount, $5
     from unnest($2::uuid[], $3::text[], $4::bigint[]) as t(account_id, direction, amount)`,
    [
      created.id,
      entries.map((e) => e.accountId),
      entries.map((e) => e.direction),
      entries.map((e) => e.amount.toString()),
      currency,
    ],
  );

  const journal = await loadJournal(client, 'id', created.id);
  if (!journal) throw new Error('Journal vanished');
  return { journal: journal.journal, replayed: false };
}

async function inTransaction<T>(
  opts: Options,
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  if (opts.client) return work(opts.client);
  const client = await pool.connect();
  try {
    await client.query('begin');
    const result = await work(client);
    await client.query('commit');
    return result;
  } catch (err) {
    await client.query('rollback').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/** Posts one balanced journal. Calling it again with the same key and content is a no-op. */
export async function post(input: PostInput, opts: Options = {}): Promise<PostResult> {
  return inTransaction(opts, (client) => postWith(client, input, null));
}

/**
 * Corrects a journal by posting its exact opposite. History is never edited. A journal can be
 * reversed once, and a reversal cannot itself be reversed (post a new correcting journal).
 */
export async function reverse(
  journalId: string,
  input: { idempotencyKey: string; reason?: string; createdBy?: string },
  opts: Options = {},
): Promise<PostResult> {
  if (!UUID.test(journalId)) throw new LedgerError('INVALID_INPUT', 'journalId must be a UUID');
  return inTransaction(opts, async (client) => {
    const original = await loadJournal(client, 'id', journalId);
    if (!original) throw new LedgerError('NOT_FOUND', `journal ${journalId} does not exist`);
    if (original.journal.reversesId) {
      throw new LedgerError('CANNOT_REVERSE_REVERSAL', 'a reversal cannot be reversed');
    }
    const flipped: EntryInput[] = original.journal.entries.map((e) => ({
      accountId: e.accountId,
      direction: e.direction === 'D' ? 'C' : 'D',
      amount: e.amount,
    }));
    try {
      return await postWith(
        client,
        {
          idempotencyKey: input.idempotencyKey,
          eventType: 'REVERSAL',
          description: input.reason ?? `Reversal of ${original.journal.eventType}`,
          referenceType: original.journal.referenceType ?? undefined,
          referenceId: original.journal.referenceId ?? undefined,
          createdBy: input.createdBy,
          entries: flipped,
        },
        journalId,
      );
    } catch (err) {
      if ((err as { code?: string }).code === '23505') {
        throw new LedgerError('ALREADY_REVERSED', `journal ${journalId} was already reversed`);
      }
      throw err;
    }
  });
}

// ---------------------------------------------------------------- reading

export async function getJournal(journalId: string, opts: Options = {}): Promise<Journal | null> {
  const found = await loadJournal(opts.client ?? pool, 'id', journalId);
  return found?.journal ?? null;
}

export async function getJournalByKey(key: string, opts: Options = {}): Promise<Journal | null> {
  const found = await loadJournal(opts.client ?? pool, 'idempotency_key', key);
  return found?.journal ?? null;
}

type BalanceRow = {
  account_id: string;
  code: string;
  currency: string;
  debits: string;
  credits: string;
  balance: string;
};

export async function getBalance(accountId: string, opts: Options = {}): Promise<Balance> {
  const db: Db = opts.client ?? pool;
  const row = (
    await db.query<BalanceRow>(
      `select account_id, code, currency, debits::text, credits::text, balance::text
       from ledger.account_balances where account_id = $1`,
      [accountId],
    )
  ).rows[0];
  if (!row)
    throw new LedgerError('ACCOUNT_NOT_FOUND', `ledger account ${accountId} does not exist`);
  return {
    accountId: row.account_id,
    code: row.code,
    currency: row.currency,
    debits: BigInt(row.debits),
    credits: BigInt(row.credits),
    balance: BigInt(row.balance),
  };
}

export async function listEntries(
  accountId: string,
  opts: Options & { limit?: number; beforeId?: string } = {},
): Promise<Entry[]> {
  const db: Db = opts.client ?? pool;
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 500);
  const rows = (
    await db.query<{
      id: string;
      account_id: string;
      direction: Direction;
      amount: string;
      currency: string;
    }>(
      `select id, account_id, direction, amount::text, currency from ledger.entries
       where account_id = $1 and ($2::bigint is null or id < $2::bigint)
       order by id desc limit $3`,
      [accountId, opts.beforeId ?? null, limit],
    )
  ).rows;
  return rows.map((e) => ({
    id: e.id,
    accountId: e.account_id,
    direction: e.direction,
    amount: BigInt(e.amount),
    currency: e.currency,
  }));
}

/** Total debits and credits per currency. They must always be equal. */
export async function trialBalance(
  opts: Options = {},
): Promise<Array<{ currency: string; debits: Kobo; credits: Kobo; balanced: boolean }>> {
  const db: Db = opts.client ?? pool;
  const rows = (
    await db.query<{ currency: string; total_debits: string; total_credits: string }>(
      'select currency, total_debits::text, total_credits::text from ledger.trial_balance order by currency',
    )
  ).rows;
  return rows.map((r) => {
    const debits = BigInt(r.total_debits);
    const credits = BigInt(r.total_credits);
    return { currency: r.currency, debits, credits, balanced: debits === credits };
  });
}
