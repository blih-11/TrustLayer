import { createHmac, timingSafeEqual } from 'node:crypto';
import type { PoolClient } from 'pg';
import type { IdentityStatus } from '@trustlayer/types';
import { pool } from '../../db.js';
import { config } from '../../config.js';
import { generateCode } from '../identity/otp.js';
import { notifier, SendFailed } from '../notifications/notifier.js';
import { CodeLimitReached, reserveSend } from '../notifications/sendLimit.js';
import { identityProvider, ProviderUnavailable, type IdentityRecord } from './provider.js';

type Kind = 'nin' | 'bvn';
type Status = IdentityStatus['nin'];

type Row = {
  nin_status: Status;
  nin_hash: string | null;
  first_name: string | null;
  last_name: string | null;
  date_of_birth: string | null;
  bvn_status: Status;
  bvn_hash: string | null;
  bvn_name_matches: boolean | null;
  code_hash: string | null;
  code_attempts: number;
  code_age: number | null;
};

const COLUMNS = `nin_status, nin_hash, first_name, last_name,
  to_char(date_of_birth, 'YYYY-MM-DD') as date_of_birth, bvn_status, bvn_hash, bvn_name_matches,
  code_hash, code_attempts, extract(epoch from now() - code_sent_at)::float as code_age`;

export class KycError extends Error {
  constructor(
    public status: number,
    message: string,
    public retryAfterSeconds?: number,
  ) {
    super(message);
  }
}

const hash = (value: string) =>
  createHmac('sha256', config.identitySecret).update(value).digest('hex');

function toStatus(row?: Row): IdentityStatus {
  const nin = row?.nin_status ?? 'not_started';
  const bvn = row?.bvn_status ?? 'not_started';
  const access =
    nin === 'in_review' || bvn === 'in_review'
      ? 'in_review'
      : nin === 'verified' && bvn === 'verified'
        ? 'full'
        : 'basic';
  return { access, nin, bvn };
}

/** Runs work on the person's row, locked, so parallel requests cannot interleave. */
async function withRow<T>(userId: string, work: (row: Row, db: PoolClient) => Promise<T>) {
  const db = await pool.connect();
  try {
    await db.query('begin');
    await db.query(
      'insert into identity_checks (user_id) values ($1) on conflict (user_id) do nothing',
      [userId],
    );
    const { rows } = await db.query<Row>(
      `select ${COLUMNS} from identity_checks where user_id = $1 for update`,
      [userId],
    );
    const result = await work(rows[0]!, db);
    await db.query('commit');
    return result;
  } catch (err) {
    await db.query('rollback').catch(() => undefined);
    throw err;
  } finally {
    db.release();
  }
}

async function update(db: PoolClient, userId: string, values: Record<string, unknown>) {
  // Column names come from this file only, never from a request.
  const names = Object.keys(values);
  const sets = names.map((name, i) => `${name} = $${i + 2}`).join(', ');
  const { rows } = await db.query<Row>(
    `update identity_checks set ${sets}, updated_at = now() where user_id = $1 returning ${COLUMNS}`,
    [userId, ...Object.values(values)],
  );
  return rows[0]!;
}

export async function getStatus(userId: string): Promise<IdentityStatus> {
  const { rows } = await pool.query<Row>(
    `select ${COLUMNS} from identity_checks where user_id = $1`,
    [userId],
  );
  return toStatus(rows[0]);
}

function assertOpen(row: Row, kind: Kind) {
  const status = toStatus(row);
  if (status.access === 'in_review') throw new KycError(409, 'Your details are being reviewed.');
  if (status[kind] === 'verified') {
    throw new KycError(409, `Your ${kind.toUpperCase()} is already verified.`);
  }
}

/** Counts the lookup before calling the provider, so parallel requests share one budget. */
async function spendLookup(userId: string, kind: Kind): Promise<string> {
  return withRow(userId, async (row, db) => {
    assertOpen(row, kind);
    if (kind === 'bvn') {
      if (row.nin_status !== 'verified') throw new KycError(409, 'Verify your NIN first.');
      if (row.code_age !== null && row.code_age < config.otpResendSeconds) {
        const wait = Math.ceil(config.otpResendSeconds - row.code_age);
        throw new KycError(429, 'Please wait before asking for another code.', wait);
      }
    }
    const used = await db.query<{ n: number }>(
      `select count(*)::int as n from identity_lookups
       where user_id = $1 and kind = $2 and created_at > now() - interval '1 hour'`,
      [userId, kind],
    );
    if (used.rows[0]!.n >= config.identityLookupsPerHour) {
      throw new KycError(429, 'Too many attempts. Try again in an hour.', 3600);
    }
    const added = await db.query<{ id: string }>(
      'insert into identity_lookups (user_id, kind) values ($1, $2) returning id',
      [userId, kind],
    );
    return added.rows[0]!.id;
  });
}

async function lookup(userId: string, kind: Kind, number: string): Promise<IdentityRecord> {
  const lookupId = await spendLookup(userId, kind);
  let record: IdentityRecord | null;
  try {
    record =
      kind === 'nin'
        ? await identityProvider.lookupNin(number)
        : await identityProvider.lookupBvn(number);
  } catch (err) {
    if (!(err instanceof ProviderUnavailable)) throw err;
    // An outage is not the person's fault: it does not use up the budget.
    await pool.query('delete from identity_lookups where id = $1', [lookupId]);
    throw new KycError(503, 'We could not reach the verification service. Nothing was saved.');
  }
  if (!record) {
    const label = kind.toUpperCase();
    throw new KycError(404, `We could not find this ${label}. Check the digits and try again.`);
  }
  return record;
}

const maskPhone = (phone: string) => `•••• ••• ${phone.slice(-4)}`;

export async function lookupNin(userId: string, nin: string) {
  const record = await lookup(userId, 'nin', nin);
  await withRow(userId, async (row, db) => {
    assertOpen(row, 'nin');
    await update(db, userId, {
      nin_status: 'pending',
      nin_hash: hash(nin),
      first_name: record.firstName,
      last_name: record.lastName,
      date_of_birth: record.dateOfBirth,
    });
  });
  return {
    name: `${record.lastName.toUpperCase()} ${record.firstName[0]}.`,
    dateOfBirth: record.dateOfBirth,
    phoneMasked: maskPhone(record.phone),
  };
}

export async function confirmNin(userId: string, confirmed: boolean): Promise<IdentityStatus> {
  return withRow(userId, async (row, db) => {
    if (row.nin_status !== 'pending') throw new KycError(409, 'Enter your NIN first.');
    const values = confirmed
      ? { nin_status: 'verified' }
      : {
          nin_status: 'failed',
          nin_hash: null,
          first_name: null,
          last_name: null,
          date_of_birth: null,
        };
    return toStatus(await update(db, userId, values));
  });
}

const sameName = (a: string | null, b: string) =>
  (a ?? '').trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

export async function startBvn(userId: string, bvn: string) {
  const record = await lookup(userId, 'bvn', bvn);
  const code = generateCode();
  await withRow(userId, async (row, db) => {
    assertOpen(row, 'bvn');
    const matches =
      sameName(row.first_name, record.firstName) &&
      sameName(row.last_name, record.lastName) &&
      row.date_of_birth === record.dateOfBirth;
    await update(db, userId, {
      bvn_status: 'pending',
      bvn_hash: hash(bvn),
      bvn_name_matches: matches,
      code_hash: hash(`${userId}:${code}`),
      code_sent_at: new Date(),
      code_attempts: 0,
    });
  });
  // The code goes to the phone on the BVN record, not the one used to sign up.
  let allowance: Awaited<ReturnType<typeof reserveSend>> | undefined;
  try {
    allowance = await reserveSend(record.phone);
    await notifier.sendCode('phone', record.phone, code);
  } catch (err) {
    await allowance?.release();
    if (!(err instanceof SendFailed || err instanceof CodeLimitReached)) throw err;
    await pool.query(
      'update identity_checks set code_hash = null, code_sent_at = null where user_id = $1',
      [userId],
    );
    if (err instanceof CodeLimitReached) {
      throw new KycError(429, err.message, err.retryAfterSeconds);
    }
    throw new KycError(503, 'We could not send your code. Please try again.');
  }
  return { phoneMasked: maskPhone(record.phone) };
}

export async function verifyBvn(userId: string, code: string): Promise<IdentityStatus> {
  try {
    const result = await withRow(userId, async (row, db) => {
      const expired =
        row.code_age === null || row.code_age > config.otpTtlMinutes * 60 || !row.code_hash;
      if (row.bvn_status !== 'pending' || expired || row.code_attempts >= config.otpMaxAttempts) {
        return null;
      }
      const given = Buffer.from(hash(`${userId}:${code}`));
      if (!timingSafeEqual(given, Buffer.from(row.code_hash!))) {
        // Returned, not thrown, so the failed attempt is committed.
        await update(db, userId, { code_attempts: row.code_attempts + 1 });
        return 'wrong' as const;
      }
      // Someone else may already hold this identity, including when this one needs review.
      const taken = await db.query(
        `select 1 from identity_checks
         where user_id <> $1 and bvn_status = 'verified' and (nin_hash = $2 or bvn_hash = $3)`,
        [userId, row.nin_hash, row.bvn_hash],
      );
      const review = !row.bvn_name_matches || (taken.rowCount ?? 0) > 0;
      return toStatus(
        await update(db, userId, {
          bvn_status: review ? 'in_review' : 'verified',
          code_hash: null,
        }),
      );
    });
    if (result === 'wrong') throw new KycError(400, 'That code is not right.');
    if (result === null) throw new KycError(400, 'That code has expired. Ask for a new one.');
    return result;
  } catch (err) {
    // Two accounts finishing at the same moment: the unique index lets only one through.
    if ((err as { code?: string }).code === '23505') {
      throw new KycError(409, 'These details are already linked to another account.');
    }
    throw err;
  }
}
