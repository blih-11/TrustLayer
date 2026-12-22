# Money ledger

The ledger is the single record of where money is. Every movement of money (a patient's
contribution, a settlement to a hospital, a repayment, a fee earned) is posted here as a
**journal** made of **entries**. Nothing else in the system is allowed to be the source of truth for
a balance.

Code: `apps/api/src/modules/ledger`. Schema: `apps/api/migrations/*_create-ledger.js`.
Tests: `apps/api/src/test/ledger.*.test.ts`.

## The rules, and who enforces them

The database enforces these itself, so a bug, a script or a manual query cannot break them:

| Rule                                                                       | Enforced by                  |
| -------------------------------------------------------------------------- | ---------------------------- |
| Debits equal credits in every journal, checked at commit                   | deferred constraint triggers |
| A journal has at least two entries and uses one currency                   | deferred constraint triggers |
| Amounts are whole kobo, greater than zero (`bigint`, never floats)         | column check                 |
| An entry uses the same currency as its account                             | composite foreign key        |
| Journals and entries can never be updated or deleted                       | triggers                     |
| Accounts are never deleted; identity never changes; closing is permanent   | triggers                     |
| Nothing can be posted to a closed account                                  | trigger                      |
| A journal is posted at most once per idempotency key                       | unique key                   |
| A reversal exactly mirrors one journal, once, and is itself never reversed | trigger and unique key       |

The code adds friendlier errors (`LedgerError`) and checks the same things first.

## Corrections: reverse, never edit

History is never changed. To correct a mistake, post the exact opposite with `reverse()`. The
original stays visible, balances return to what they were, and the audit trail shows both. A
reversal cannot be reversed; post a new correcting journal instead.

## Idempotency

Every `post()` needs an `idempotencyKey`. Use a key that names the business event, for example
`settlement:F-1001` or `webhook:evt_123`.

- Same key, same content: returns the original journal (`replayed: true`). Safe to retry.
- Same key, different content: `IDEMPOTENCY_CONFLICT`. This is always a bug in the caller.
- Several identical requests at once: exactly one journal is written.

## Using it

```ts
import {
  ensureSystemAccounts,
  openAccount,
  post,
  reverse,
  getBalance,
  nairaToKobo,
} from '../ledger/index.js';

const chart = await ensureSystemAccounts(); // the company's standard accounts
const hospitalPayable = await openAccount({
  code: 'HOSPITAL_PAYABLE',
  type: 'liability',
  ownerType: 'hospital',
  ownerId: hospitalId,
});

await post({
  idempotencyKey: `contribution:${financingId}`,
  eventType: 'PATIENT_CONTRIBUTION',
  referenceType: 'financing',
  referenceId: financingId,
  entries: [
    { accountId: chart.CASH_POOL.id, direction: 'D', amount: nairaToKobo('100000') },
    { accountId: hospitalPayable.id, direction: 'C', amount: nairaToKobo('100000') },
  ],
});
```

To make a posting part of a larger business transaction (for example a status change that must
succeed or fail together with it), pass the transaction's client: `post(input, { client })`.

## Chart of accounts

Normal side is the side that grows the balance. `getBalance()` reports a positive number when an
account holds its normal side.

| Code                  | Type      | Normal side | Meaning                                          |
| --------------------- | --------- | ----------- | ------------------------------------------------ |
| `CAPITAL`             | equity    | credit      | Capital funding the financing pool               |
| `CASH_POOL`           | asset     | debit       | Cash available to settle hospitals               |
| `CASH_IN_TRANSIT`     | asset     | debit       | Payments sent, not yet confirmed by the provider |
| `LOAN_PRINCIPAL_RECV` | asset     | debit       | Principal owed by patients                       |
| `LOAN_FEE_RECV`       | asset     | debit       | Financing charges owed by patients               |
| `ECL_ALLOWANCE`       | asset     | credit      | Expected credit losses (a contra asset)          |
| `HOSPITAL_PAYABLE`    | liability | credit      | Owed to a hospital (one account per hospital)    |
| `UNEARNED_FEE`        | liability | credit      | Fees charged but not yet earned                  |
| `FEE_INCOME`          | revenue   | credit      | Financing fees earned                            |
| `HOSPITAL_FEE_INCOME` | revenue   | credit      | Hospital fees earned                             |
| `CREDIT_LOSS_EXPENSE` | expense   | debit       | Provisions and write-offs                        |

## Worked example (from the PRD)

A ₦500,000 bill: the patient pays ₦100,000, TrustLayer finances ₦400,000 and pays the hospital
₦500,000. The ₦40,000 fee is only illustrative, because pricing is still undecided. This exact
sequence runs in `ledger.service.test.ts`.

| Step                             | Debit                 | Credit                                                   | Amount  |
| -------------------------------- | --------------------- | -------------------------------------------------------- | ------- |
| Patient contribution confirmed   | `CASH_POOL`           | `HOSPITAL_PAYABLE`                                       | 100,000 |
| Financing agreed: principal      | `LOAN_PRINCIPAL_RECV` | `HOSPITAL_PAYABLE`                                       | 400,000 |
| Financing agreed: fee            | `LOAN_FEE_RECV`       | `UNEARNED_FEE`                                           | 40,000  |
| Settlement sent                  | `HOSPITAL_PAYABLE`    | `CASH_IN_TRANSIT`                                        | 500,000 |
| Settlement confirmed by provider | `CASH_IN_TRANSIT`     | `CASH_POOL`                                              | 500,000 |
| Instalment received              | `CASH_POOL`           | `LOAN_PRINCIPAL_RECV` 100,000 and `LOAN_FEE_RECV` 10,000 | 110,000 |
| Fee earned for that instalment   | `UNEARNED_FEE`        | `FEE_INCOME`                                             | 10,000  |

After settlement the hospital payable is zero and no revenue exists yet: the financing principal
is a receivable, not income (as the PRD requires). Only the ₦10,000 fee that has been earned
appears in `FEE_INCOME`.

## Production setup (required before real money moves)

The tests use an owner role that can truncate tables. The API's role in production must not.
After provisioning, run (with your real role name):

```sql
revoke all on schema ledger from public;
grant usage on schema ledger to trustlayer_api;
grant select, insert on ledger.journals, ledger.entries to trustlayer_api;
grant select, insert, update on ledger.accounts to trustlayer_api;  -- triggers limit updates to closing
grant usage, select on sequence ledger.entries_id_seq to trustlayer_api;
grant select on ledger.account_balances, ledger.trial_balance to trustlayer_api;
```

Also schedule these checks and alert on any failure:

- `select * from ledger.trial_balance` must show equal debits and credits for every currency
- `CASH_POOL` plus `CASH_IN_TRANSIT` must match the payment provider's statement (daily reconciliation)

## What is not here yet

- **Business postings.** The posting templates for contribution, agreement, settlement, repayment
  and fee recognition belong with the Healthcare module. They depend on decisions still open with
  product: whether fees are earned upfront or over the repayment period, the contribution model,
  and whether capital comes from TrustLayer or a licensed partner.
- **HTTP endpoints.** The ledger is internal. Admin and reporting endpoints will read from it
  through the Healthcare and admin modules, with their own permissions.
- **Balance snapshots.** Balances are computed from entries on demand. Add snapshots when volume
  makes that slow.
