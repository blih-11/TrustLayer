import './setup.js';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  closeAccount,
  ensureSystemAccounts,
  formatKobo,
  getBalance,
  getJournal,
  getJournalByKey,
  LedgerError,
  listEntries,
  nairaToKobo,
  openAccount,
  post,
  reverse,
  trialBalance,
  type Account,
  type EntryInput,
} from '../modules/ledger/index.js';
import { pool } from '../db.js';
import { closePool, nextKey, resetLedger } from './ledger-helpers.js';

let cash: Account;
let payable: Account;

before(resetLedger);
after(async () => {
  await resetLedger();
  await closePool();
});
beforeEach(async () => {
  await resetLedger();
  cash = await openAccount({ code: 'CASH_POOL', type: 'asset' });
  payable = await openAccount({ code: 'HOSPITAL_PAYABLE', type: 'liability' });
});

const D = (account: Account, amount: EntryInput['amount']): EntryInput => ({
  accountId: account.id,
  direction: 'D',
  amount,
});
const C = (account: Account, amount: EntryInput['amount']): EntryInput => ({
  accountId: account.id,
  direction: 'C',
  amount,
});
const simple = (amount: EntryInput['amount'] = 1000, key = nextKey()) => ({
  idempotencyKey: key,
  eventType: 'TEST',
  entries: [D(cash, amount), C(payable, amount)],
});
const failsWith = (code: string) => (e: unknown) => e instanceof LedgerError && e.code === code;
const count = async (table: string) =>
  (await pool.query(`select count(*)::int as n from ledger.${table}`)).rows[0].n as number;

describe('accounts', () => {
  it('opens an account once and returns the same one afterwards', async () => {
    const again = await openAccount({ code: 'CASH_POOL', type: 'asset' });
    assert.equal(again.id, cash.id);
    assert.equal(again.normalSide, 'D');
    assert.equal(payable.normalSide, 'C');
  });

  it('keeps accounts apart per owner', async () => {
    const h1 = await openAccount({
      code: 'HOSPITAL_PAYABLE',
      type: 'liability',
      ownerType: 'hospital',
      ownerId: randomUUID(),
    });
    const h2 = await openAccount({
      code: 'HOSPITAL_PAYABLE',
      type: 'liability',
      ownerType: 'hospital',
      ownerId: randomUUID(),
    });
    assert.notEqual(h1.id, h2.id);
    assert.notEqual(h1.id, payable.id);
    assert.equal(
      (
        await openAccount({
          code: 'HOSPITAL_PAYABLE',
          type: 'liability',
          ownerType: 'hospital',
          ownerId: h1.ownerId!,
        })
      ).id,
      h1.id,
    );
  });

  it('needs an owner type and id together, and opens the standard chart', async () => {
    await assert.rejects(
      openAccount({ code: 'X', type: 'asset', ownerType: 'hospital' }),
      failsWith('INVALID_INPUT'),
    );
    const chart = await ensureSystemAccounts();
    assert.equal(chart.ECL_ALLOWANCE?.normalSide, 'C');
    assert.equal(chart.CASH_POOL?.normalSide, 'D');
    assert.equal((await ensureSystemAccounts()).CASH_POOL?.id, chart.CASH_POOL?.id);
  });
});

describe('posting', () => {
  it('posts a balanced journal and updates balances on each normal side', async () => {
    const { journal, replayed } = await post({
      ...simple(50_000),
      description: 'Contribution',
      referenceType: 'financing',
      referenceId: 'F-1',
    });
    assert.equal(replayed, false);
    assert.equal(journal.entries.length, 2);
    assert.equal(journal.referenceId, 'F-1');
    assert.equal((await getBalance(cash.id)).balance, 50_000n);
    assert.equal((await getBalance(payable.id)).balance, 50_000n);
    assert.equal((await getJournal(journal.id))?.entries.length, 2);
    assert.equal((await getJournalByKey(journal.idempotencyKey))?.id, journal.id);
  });

  it('handles amounts beyond the safe integer range exactly', async () => {
    const big = 9_007_199_254_740_993n; // 2^53 + 1
    await post(simple(big));
    assert.equal((await getBalance(cash.id)).balance, big);
    assert.equal((await listEntries(cash.id))[0]?.amount, big);
  });

  it('rejects journals that are wrong, without writing anything', async () => {
    const cases: Array<[string, () => Promise<unknown>]> = [
      [
        'UNBALANCED',
        () =>
          post({
            idempotencyKey: nextKey(),
            eventType: 'T',
            entries: [D(cash, 100), C(payable, 99)],
          }),
      ],
      [
        'INVALID_INPUT',
        () => post({ idempotencyKey: nextKey(), eventType: 'T', entries: [D(cash, 100)] }),
      ],
      ['INVALID_INPUT', () => post(simple(0))],
      ['INVALID_INPUT', () => post(simple(-5))],
      ['INVALID_INPUT', () => post(simple(10.5))],
      ['INVALID_INPUT', () => post(simple('1e3'))],
      ['INVALID_INPUT', () => post(simple(Number.MAX_SAFE_INTEGER + 2))],
      ['INVALID_INPUT', () => post({ ...simple(), idempotencyKey: '  ' })],
      [
        'INVALID_INPUT',
        () =>
          post({
            idempotencyKey: nextKey(),
            eventType: 'T',
            entries: [{ accountId: cash.id, direction: 'X' as 'D', amount: 5 }, C(payable, 5)],
          }),
      ],
      [
        'ACCOUNT_NOT_FOUND',
        () =>
          post({
            idempotencyKey: nextKey(),
            eventType: 'T',
            entries: [D(cash, 5), { accountId: randomUUID(), direction: 'C', amount: 5 }],
          }),
      ],
    ];
    for (const [code, run] of cases) await assert.rejects(run(), failsWith(code));
    assert.equal(await count('journals'), 0);
    assert.equal(await count('entries'), 0);
  });

  it('refuses closed accounts and mixed currencies', async () => {
    const usd = await openAccount({ code: 'CASH_POOL', type: 'asset', currency: 'USD' });
    await assert.rejects(
      post({ idempotencyKey: nextKey(), eventType: 'T', entries: [D(cash, 5), C(usd, 5)] }),
      failsWith('MIXED_CURRENCY'),
    );
    await closeAccount(payable.id);
    await assert.rejects(post(simple(5)), failsWith('ACCOUNT_CLOSED'));
  });
});

describe('idempotency', () => {
  it('replays the same request without posting twice', async () => {
    const input = simple(2_500, 'settle:F-1');
    const first = await post(input);
    const second = await post(input);
    assert.equal(second.replayed, true);
    assert.equal(second.journal.id, first.journal.id);
    assert.equal(await count('journals'), 1);
    assert.equal(await count('entries'), 2);
    assert.equal((await getBalance(cash.id)).balance, 2_500n);
  });

  it('refuses the same key with different content', async () => {
    await post(simple(2_500, 'same-key'));
    await assert.rejects(post(simple(2_501, 'same-key')), failsWith('IDEMPOTENCY_CONFLICT'));
    await assert.rejects(
      post({ ...simple(2_500, 'same-key'), referenceId: 'other' }),
      failsWith('IDEMPOTENCY_CONFLICT'),
    );
  });

  it('posts exactly once when the same request arrives many times at once', async () => {
    const input = simple(777, 'webhook:evt_123');
    const results = await Promise.all(Array.from({ length: 8 }, () => post(input)));
    assert.equal(new Set(results.map((r) => r.journal.id)).size, 1);
    assert.equal(results.filter((r) => !r.replayed).length, 1);
    assert.equal(await count('journals'), 1);
    assert.equal((await getBalance(cash.id)).balance, 777n);
  });
});

describe('reversal', () => {
  it('posts the exact opposite and restores the balances', async () => {
    const { journal } = await post(simple(900));
    const { journal: reversal } = await reverse(journal.id, {
      idempotencyKey: 'rev-1',
      reason: 'Bill cancelled',
    });
    assert.equal(reversal.reversesId, journal.id);
    assert.equal(reversal.eventType, 'REVERSAL');
    assert.equal((await getBalance(cash.id)).balance, 0n);
    assert.equal((await getBalance(payable.id)).balance, 0n);
    assert.equal((await getBalance(cash.id)).debits, 900n); // history is kept
    assert.equal(await count('journals'), 2);
  });

  it('is idempotent, and allows only one reversal per journal', async () => {
    const { journal } = await post(simple(900));
    const first = await reverse(journal.id, { idempotencyKey: 'rev-1' });
    const replay = await reverse(journal.id, { idempotencyKey: 'rev-1' });
    assert.equal(replay.replayed, true);
    assert.equal(replay.journal.id, first.journal.id);
    await assert.rejects(
      reverse(journal.id, { idempotencyKey: 'rev-2' }),
      failsWith('ALREADY_REVERSED'),
    );
    assert.equal(await count('journals'), 2);
  });

  it('refuses to reverse a reversal or an unknown journal', async () => {
    const { journal } = await post(simple(900));
    const { journal: reversal } = await reverse(journal.id, { idempotencyKey: 'rev-1' });
    await assert.rejects(
      reverse(reversal.id, { idempotencyKey: 'rev-x' }),
      failsWith('CANNOT_REVERSE_REVERSAL'),
    );
    await assert.rejects(
      reverse(randomUUID(), { idempotencyKey: 'rev-y' }),
      failsWith('NOT_FOUND'),
    );
  });
});

describe('inside a caller transaction', () => {
  it('commits and rolls back together with the caller', async () => {
    const rolledBack = await pool.connect();
    await rolledBack.query('begin');
    await post(simple(100, 'tx-rollback'), { client: rolledBack });
    await rolledBack.query('rollback');
    rolledBack.release();
    assert.equal(await count('journals'), 0);

    const committed = await pool.connect();
    await committed.query('begin');
    await post(simple(100, 'tx-commit'), { client: committed });
    await committed.query('commit');
    committed.release();
    assert.equal(await count('journals'), 1);
  });
});

describe('listing and the trial balance', () => {
  it('lists entries newest first, with paging', async () => {
    for (const n of [10, 20, 30]) await post(simple(n));
    const all = await listEntries(cash.id);
    assert.deepEqual(
      all.map((e) => e.amount),
      [30n, 20n, 10n],
    );
    const older = await listEntries(cash.id, { beforeId: all[0]!.id, limit: 1 });
    assert.deepEqual(
      older.map((e) => e.amount),
      [20n],
    );
  });

  it('shows debits equal to credits', async () => {
    await post(simple(1234));
    const trial = await trialBalance();
    assert.equal(trial.length, 1);
    assert.equal(trial[0]?.balanced, true);
    assert.equal(trial[0]?.debits, 1234n);
  });
});

describe('money helpers', () => {
  it('converts naira to kobo without floating point and formats it back', () => {
    assert.equal(nairaToKobo('500000'), 50_000_000n);
    assert.equal(nairaToKobo('0.1') + nairaToKobo('0.2'), 30n);
    assert.equal(nairaToKobo(12.5), 1250n);
    assert.throws(() => nairaToKobo('1.234'), LedgerError);
    assert.throws(() => nairaToKobo('abc'), LedgerError);
    assert.equal(formatKobo(50_000_000n), '₦500,000.00');
    assert.equal(formatKobo(5n), '₦0.05');
    assert.equal(formatKobo(-123_456n), '-₦1,234.56');
  });
});

// The worked example from the PRD: a ₦500,000 bill, ₦100,000 paid by the patient,
// ₦400,000 financed. The fee (₦40,000) is illustrative, because pricing is still undecided.
describe('PRD example: a ₦500,000 financed bill', () => {
  it('keeps principal out of revenue and balances at every step', async () => {
    const hospital = randomUUID();
    const financing = 'F-1001';
    const naira = (n: number | string) => nairaToKobo(n);

    const chart = await ensureSystemAccounts();
    const A = (code: string) => chart[code] as Account;
    const hospitalPayable = await openAccount({
      code: 'HOSPITAL_PAYABLE',
      type: 'liability',
      ownerType: 'hospital',
      ownerId: hospital,
    });
    const step = (key: string, eventType: string, entries: EntryInput[]) =>
      post({
        idempotencyKey: `${financing}:${key}`,
        eventType,
        referenceType: 'financing',
        referenceId: financing,
        entries,
      });

    await step('capital', 'CAPITAL_IN', [
      D(A('CASH_POOL'), naira(1_000_000)),
      C(A('CAPITAL'), naira(1_000_000)),
    ]);
    await step('contribution', 'PATIENT_CONTRIBUTION', [
      D(A('CASH_POOL'), naira(100_000)),
      C(hospitalPayable, naira(100_000)),
    ]);
    await step('agreement', 'FINANCING_AGREED', [
      D(A('LOAN_PRINCIPAL_RECV'), naira(400_000)),
      C(hospitalPayable, naira(400_000)),
      D(A('LOAN_FEE_RECV'), naira(40_000)),
      C(A('UNEARNED_FEE'), naira(40_000)),
    ]);
    assert.equal((await getBalance(hospitalPayable.id)).balance, naira(500_000));

    await step('settle-sent', 'SETTLEMENT_SENT', [
      D(hospitalPayable, naira(500_000)),
      C(A('CASH_IN_TRANSIT'), naira(500_000)),
    ]);
    await step('settle-confirmed', 'SETTLEMENT_CONFIRMED', [
      D(A('CASH_IN_TRANSIT'), naira(500_000)),
      C(A('CASH_POOL'), naira(500_000)),
    ]);

    // After settlement the hospital is fully paid, the cash left the pool, and no revenue exists yet.
    assert.equal((await getBalance(hospitalPayable.id)).balance, 0n);
    assert.equal((await getBalance(A('CASH_IN_TRANSIT').id)).balance, 0n);
    assert.equal((await getBalance(A('CASH_POOL').id)).balance, naira(600_000));
    assert.equal((await getBalance(A('LOAN_PRINCIPAL_RECV').id)).balance, naira(400_000));
    assert.equal((await getBalance(A('FEE_INCOME').id)).balance, 0n);

    // First instalment of ₦110,000 (₦100,000 principal + ₦10,000 fee), and its fee is earned.
    await step('repay-1', 'REPAYMENT', [
      D(A('CASH_POOL'), naira(110_000)),
      C(A('LOAN_PRINCIPAL_RECV'), naira(100_000)),
      C(A('LOAN_FEE_RECV'), naira(10_000)),
    ]);
    await step('fee-1', 'FEE_RECOGNISED', [
      D(A('UNEARNED_FEE'), naira(10_000)),
      C(A('FEE_INCOME'), naira(10_000)),
    ]);

    assert.equal((await getBalance(A('CASH_POOL').id)).balance, naira(710_000));
    assert.equal((await getBalance(A('LOAN_PRINCIPAL_RECV').id)).balance, naira(300_000));
    assert.equal((await getBalance(A('LOAN_FEE_RECV').id)).balance, naira(30_000));
    assert.equal((await getBalance(A('UNEARNED_FEE').id)).balance, naira(30_000));
    assert.equal((await getBalance(A('FEE_INCOME').id)).balance, naira(10_000)); // only the earned fee is revenue

    const trial = await trialBalance();
    assert.equal(trial[0]?.balanced, true);

    // A mistaken repayment is corrected by a reversal, never by editing.
    const repay = await getJournalByKey(`${financing}:repay-1`);
    await reverse(repay!.id, {
      idempotencyKey: `${financing}:repay-1:reversal`,
      reason: 'Payment failed at the provider',
    });
    assert.equal((await getBalance(A('CASH_POOL').id)).balance, naira(600_000));
    assert.equal((await getBalance(A('LOAN_PRINCIPAL_RECV').id)).balance, naira(400_000));
    assert.equal((await trialBalance())[0]?.balanced, true);
  });
});
