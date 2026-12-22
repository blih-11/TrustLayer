import './setup.js';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { closeAccount, openAccount } from '../modules/ledger/index.js';
import { pool } from '../db.js';
import { attempt, closePool, nextKey, rawJournal, resetLedger } from './ledger-helpers.js';

// These tests go around the application code and talk to the database directly,
// to prove the ledger rules hold even if the code (or a person with SQL access) gets it wrong.

let cash = '';
let payable = '';

before(resetLedger);
after(async () => {
  await resetLedger();
  await closePool();
});
beforeEach(async () => {
  await resetLedger();
  cash = (await openAccount({ code: 'CASH_POOL', type: 'asset' })).id;
  payable = (await openAccount({ code: 'HOSPITAL_PAYABLE', type: 'liability' })).id;
});

const pair = (amount: number | string = 100) => [
  { account: '', direction: 'D', amount },
  { account: '', direction: 'C', amount },
];
const withAccounts = (entries: ReturnType<typeof pair>) => [
  { ...entries[0]!, account: cash },
  { ...entries[1]!, account: payable },
];

describe('balancing', () => {
  it('accepts a balanced journal', async () => {
    const error = await attempt(async (c) => {
      await rawJournal(c, withAccounts(pair(500)));
    });
    assert.equal(error, null);
  });

  it('rejects an unbalanced journal when it is committed', async () => {
    const error = await attempt(async (c) => {
      await rawJournal(c, [
        { account: cash, direction: 'D', amount: 100 },
        { account: payable, direction: 'C', amount: 99 },
      ]);
    });
    assert.match(error ?? '', /not balanced/);
    assert.equal((await pool.query('select 1 from ledger.journals')).rowCount, 0);
  });

  it('rejects a journal with no entries or only one entry', async () => {
    const none = await attempt(async (c) => {
      await rawJournal(c, []);
    });
    assert.match(none ?? '', /at least 2 entries/);
    const one = await attempt(async (c) => {
      await rawJournal(c, [{ account: cash, direction: 'D', amount: 100 }]);
    });
    assert.match(one ?? '', /at least 2 entries/);
  });

  it('rejects zero and negative amounts, and bad directions', async () => {
    for (const amount of [0, -5]) {
      const error = await attempt(async (c) => {
        await rawJournal(c, [
          { account: cash, direction: 'D', amount },
          { account: payable, direction: 'C', amount },
        ]);
      });
      assert.match(error ?? '', /check constraint/);
    }
    const bad = await attempt(async (c) => {
      await rawJournal(c, [
        { account: cash, direction: 'X', amount: 10 },
        { account: payable, direction: 'C', amount: 10 },
      ]);
    });
    assert.match(bad ?? '', /check constraint/);
  });

  it('rejects an entry whose currency differs from its account', async () => {
    const error = await attempt(async (c) => {
      await rawJournal(c, [
        { account: cash, direction: 'D', amount: 100, currency: 'USD' },
        { account: payable, direction: 'C', amount: 100, currency: 'USD' },
      ]);
    });
    assert.match(error ?? '', /foreign key/);
  });

  it('rejects a journal that mixes currencies', async () => {
    const usdA = (await openAccount({ code: 'CASH_POOL', type: 'asset', currency: 'USD' })).id;
    const usdB = (
      await openAccount({ code: 'HOSPITAL_PAYABLE', type: 'liability', currency: 'USD' })
    ).id;
    const error = await attempt(async (c) => {
      await rawJournal(c, [
        { account: cash, direction: 'D', amount: 100 },
        { account: payable, direction: 'C', amount: 100 },
        { account: usdA, direction: 'D', amount: 50, currency: 'USD' },
        { account: usdB, direction: 'C', amount: 50, currency: 'USD' },
      ]);
    });
    assert.match(error ?? '', /mixes currencies/);
  });

  it('refuses a second journal with the same idempotency key', async () => {
    const key = nextKey('dup');
    await attempt(async (c) => {
      await rawJournal(c, withAccounts(pair()), { key });
    });
    const error = await attempt(async (c) => {
      await rawJournal(c, withAccounts(pair()), { key });
    });
    assert.match(error ?? '', /duplicate key/);
  });
});

describe('history cannot be changed', () => {
  async function seed() {
    let journalId = '';
    await attempt(async (c) => {
      journalId = await rawJournal(c, withAccounts(pair(100)));
    });
    return journalId;
  }

  it('blocks updates and deletes on entries and journals', async () => {
    const id = await seed();
    const statements = [
      'update ledger.entries set amount = 1',
      'delete from ledger.entries',
      "update ledger.journals set event_type = 'EDITED'",
      'delete from ledger.journals',
    ];
    for (const sql of statements) {
      const error = await attempt(async (c) => {
        await c.query(sql);
      });
      assert.match(error ?? '', /append-only/, sql);
    }
    const left = await pool.query(
      'select count(*)::int as n from ledger.entries where journal_id = $1',
      [id],
    );
    assert.equal(left.rows[0].n, 2);
  });

  it('protects account identity, allows closing once, and never deletes', async () => {
    const guarded = [
      ['delete from ledger.accounts', /cannot be deleted/],
      ["update ledger.accounts set code = 'OTHER'", /identity cannot be changed/],
      ["update ledger.accounts set currency = 'USD'", /identity cannot be changed/],
      [
        "update ledger.accounts set normal_side = 'C' where normal_side = 'D'",
        /identity cannot be changed/,
      ],
    ] as const;
    for (const [sql, pattern] of guarded) {
      const error = await attempt(async (c) => {
        await c.query(sql);
      });
      assert.match(error ?? '', pattern, sql);
    }
    await closeAccount(cash);
    const reopen = await attempt(async (c) => {
      await c.query('update ledger.accounts set closed_at = null where id = $1', [cash]);
    });
    assert.match(reopen ?? '', /cannot be reopened/);
  });

  it('refuses postings to a closed account', async () => {
    await closeAccount(cash);
    const error = await attempt(async (c) => {
      await rawJournal(c, withAccounts(pair()));
    });
    assert.match(error ?? '', /is closed/);
  });
});

describe('reversals', () => {
  async function original() {
    let id = '';
    await attempt(async (c) => {
      id = await rawJournal(c, withAccounts(pair(300)));
    });
    return id;
  }
  const mirror = (amount: number) => [
    { account: cash, direction: 'C', amount },
    { account: payable, direction: 'D', amount },
  ];

  it('accepts an exact mirror once', async () => {
    const id = await original();
    const ok = await attempt(async (c) => {
      await rawJournal(c, mirror(300), { reverses: id });
    });
    assert.equal(ok, null);
    const again = await attempt(async (c) => {
      await rawJournal(c, mirror(300), { reverses: id });
    });
    assert.match(again ?? '', /duplicate key/);
  });

  it('rejects a reversal that does not mirror the original', async () => {
    const id = await original();
    const wrongAmount = await attempt(async (c) => {
      await rawJournal(c, mirror(299), { reverses: id });
    });
    assert.match(wrongAmount ?? '', /does not mirror/);
    const sameDirection = await attempt(async (c) => {
      await rawJournal(c, withAccounts(pair(300)), { reverses: id });
    });
    assert.match(sameDirection ?? '', /does not mirror/);
  });

  it('rejects reversing a reversal', async () => {
    const id = await original();
    let reversalId = '';
    await attempt(async (c) => {
      reversalId = await rawJournal(c, mirror(300), { reverses: id });
    });
    const error = await attempt(async (c) => {
      await rawJournal(c, withAccounts(pair(300)), { reverses: reversalId });
    });
    assert.match(error ?? '', /cannot reverse a reversal/);
  });
});

describe('read models', () => {
  it('keeps total debits equal to total credits and shows balances on the normal side', async () => {
    await attempt(async (c) => {
      await rawJournal(c, withAccounts(pair(700)));
    });
    const trial = await pool.query('select * from ledger.trial_balance');
    assert.equal(trial.rows[0].total_debits, trial.rows[0].total_credits);
    const balances = await pool.query(
      'select code, balance::text from ledger.account_balances order by code',
    );
    assert.deepEqual(
      balances.rows.map((r) => [r.code, r.balance]),
      [
        ['CASH_POOL', '700'],
        ['HOSPITAL_PAYABLE', '700'],
      ],
    );
  });
});
