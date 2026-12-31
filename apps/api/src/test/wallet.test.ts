import './setup.js';
import { randomBytes } from 'node:crypto';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { pool } from '../db.js';
import { makeOffer } from '../modules/health/offer.js';
import { mockBank, setBank, signBankEvent } from '../modules/wallet/bank.js';
import {
  bearer,
  closeDb,
  createAccount,
  get,
  post,
  resetDb,
  startTestServer,
  stopTestServer,
  type Account,
} from './helpers.js';

process.env.BANK_WEBHOOK_SECRET = randomBytes(32).toString('hex');

let server: Server;
let base = '';
const clear = async () => {
  await pool.query(
    'truncate wallet_entries, wallets, health_decisions, health_applications, hospitals cascade',
  );
  await resetDb();
  setBank(mockBank);
};
before(async () => {
  ({ server, base } = await startTestServer());
});
after(async () => {
  await stopTestServer(server);
  await clear();
  await closeDb();
});
beforeEach(clear);

/** A verified patient with a wallet and a 500,000 bill awaiting their 150,000. */
async function setUp() {
  const patient = await createAccount(base);
  const one = async (sql: string, params: unknown[]) =>
    (await pool.query<{ id: string }>(`${sql} returning id`, params)).rows[0]!.id;
  const hospital = await one(
    `insert into hospitals (name, category, city, area, address, hours, settlement_bank_code,
                            settlement_account)
     values ('H', 'Clinic', 'Lagos', 'Lekki', '1 Road', 'Always', '000', '0000000000')`,
    [],
  );
  const branch = await one(
    `insert into hospital_branches (hospital_id, name, address) values ($1, 'Main', '1 Road')`,
    [hospital],
  );
  const staff = await one(
    `insert into hospital_staff (hospital_id, name, email, role)
     values ($1, 'Ada', 'a@h.example', 'administrator')`,
    [hospital],
  );
  const id = await one(
    `insert into health_applications
       (reference, user_id, hospital_id, branch_id, created_by, treatment_category, total_bill,
        patient_label, masked_phone, consent_given, profile_linked)
     select 'HF-2026-0001', u.id, $2, $3, $4, 'Surgery', 500000, 'P', '1234', true, true
     from users u where u.email = $1`,
    [patient.email, hospital, branch, staff],
  );
  await pool.query(
    `insert into identity_checks (user_id, nin_status, bvn_status, first_name, last_name)
     select id, 'verified', 'verified', 'Adaeze', 'Okafor' from users where email = $1`,
    [patient.email],
  );
  const wallet = await post(base, '/health/wallet', {}, bearer(patient.accessToken));
  return { patient, id, account: String(wallet.body.accountNumber) };
}

async function bankEvent(body: object, key = process.env.BANK_WEBHOOK_SECRET!) {
  const text = JSON.stringify(body);
  const res = await fetch(`${base}/webhooks/bank`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-bank-signature': signBankEvent(text, key) },
    body: text,
  });
  return res.status;
}
const deposit = (accountNumber: string, amount = 150_000, reference = 'DEP-1') =>
  bankEvent({ type: 'credit', reference, accountNumber, amount, source: 'customer' });
const lenderPays = (accountNumber: string, amount = 350_000) =>
  bankEvent({
    type: 'credit',
    reference: 'LEN-1',
    accountNumber,
    amount,
    source: 'lender',
    applicationReference: 'HF-2026-0001',
  });

const act = (a: Account, id: string, step: string) =>
  post(base, `/health/applications/${id}/${step}`, {}, bearer(a.accessToken));
const wallet = async (a: Account) =>
  (await get(base, '/health/wallet', bearer(a.accessToken))).body;
const status = async (id: string) =>
  (await pool.query('select status from health_applications where id = $1', [id])).rows[0].status;
/** Stands in for review, offer and agreement, which health.test covers. */
const signed = (id: string) =>
  pool.query(
    "update health_applications set status = 'ready_for_settlement', offer = $2 where id = $1",
    [id, JSON.stringify(makeOffer(500_000, 0, 3))],
  );
async function withdrawAll(a: Account, accountNumber = '0123456780') {
  await post(base, '/auth/step-up', { pin: a.pin }, bearer(a.accessToken));
  return post(
    base,
    '/health/wallet/withdraw',
    { amount: 150_000, bankCode: '058', accountNumber },
    bearer(a.accessToken),
  );
}

describe('patient wallet', () => {
  it('needs the contribution before assessment, and counts a repeated event once', async () => {
    const { patient, id, account } = await setUp();
    assert.equal((await act(patient, id, 'assess')).status, 402);
    await deposit(account);
    await deposit(account);
    assert.equal((await act(patient, id, 'assess')).status, 200);
    const w = await wallet(patient);
    assert.deepEqual([w.balance, w.held, w.available], [150_000, 150_000, 0]);
  });

  it('pays the hospital in full once the lender pays', async () => {
    const { patient, id, account } = await setUp();
    await deposit(account);
    await signed(id);
    assert.equal(await lenderPays(account), 200);
    assert.equal(await lenderPays(account), 200);
    assert.equal(await status(id), 'settled');
    assert.equal((await wallet(patient)).balance, 0);
  });

  it('keeps the money if the transfer fails', async () => {
    const { patient, id, account } = await setUp();
    setBank({ ...mockBank, transfer: async () => 'failed' });
    await deposit(account);
    await signed(id);
    await lenderPays(account);
    assert.equal(await status(id), 'ready_for_settlement');
    const w = await wallet(patient);
    assert.deepEqual([w.balance, w.available], [500_000, 0]);
  });

  it('never lets the patient take lender money that does not match', async () => {
    const { patient, id, account } = await setUp();
    await signed(id);
    await lenderPays(account, 1000);
    assert.equal((await wallet(patient)).available, 0);
    assert.equal(await status(id), 'ready_for_settlement');
  });

  it('frees the contribution on cancel, for a withdrawal to their own account only', async () => {
    const { patient, id, account } = await setUp();
    await deposit(account);
    await act(patient, id, 'assess');
    assert.equal((await withdrawAll(patient)).status, 409);
    await act(patient, id, 'cancel');
    assert.equal((await withdrawAll(patient, '0123456781')).status, 400);
    assert.equal((await withdrawAll(patient)).status, 202);
    assert.equal((await withdrawAll(patient)).status, 409);
    assert.equal((await wallet(patient)).balance, 0);
  });

  it('refuses a forged bank event', async () => {
    const { patient, account } = await setUp();
    const body = {
      type: 'credit',
      reference: 'F',
      accountNumber: account,
      amount: 5,
      source: 'customer',
    };
    assert.equal(await bankEvent(body, 'x'.repeat(64)), 401);
    assert.equal((await wallet(patient)).balance, 0);
  });
});
