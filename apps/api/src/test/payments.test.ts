import './setup.js';
import { createHmac, randomBytes } from 'node:crypto';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { applicationSchema, paymentSchema } from '@trustlayer/types';
import { pool } from '../db.js';
import { makeOffer } from '../modules/health/offer.js';
import { setPaymentProvider, type Checkout, type Verified } from '../modules/payments/paystack.js';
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

process.env.PAYSTACK_SECRET_KEY = `sk_test_${randomBytes(16).toString('hex')}`;

let server: Server;
let base = '';
let started: Checkout[] = [];
let answer: Verified | null = null;
setPaymentProvider({
  async start(checkout) {
    started.push(checkout);
    return `https://checkout.example/${checkout.reference}`;
  },
  async verify() {
    return answer;
  },
});

const clear = async () => {
  await pool.query('truncate payments, health_decisions, health_applications, hospitals cascade');
  await resetDb();
  started = [];
  answer = null;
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

/** A patient with a signed agreement, waiting to pay 150,000 of a 500,000 bill. */
async function setUp(subaccount: string | null = 'ACCT_test') {
  const patient = await createAccount(base);
  const one = async (sql: string, params: unknown[]) =>
    (await pool.query<{ id: string }>(`${sql} returning id`, params)).rows[0]!.id;
  const hospital = await one(
    `insert into hospitals (name, category, city, area, address, hours, paystack_subaccount)
     values ('H', 'Clinic', 'Lagos', 'Lekki', '1 Road', 'Always', $1)`,
    [subaccount],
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
        patient_label, masked_phone, status, offer)
     select 'HF-2026-0001', u.id, $2, $3, $4, 'Surgery', 500000, 'P', '1234', 'awaiting_deposit', $5
     from users u where u.email = $1`,
    [patient.email, hospital, branch, staff, JSON.stringify(makeOffer(500_000, 0, 3))],
  );
  return { patient, id };
}

const pay = (a: Account, applicationId: string, amount = 150_000) =>
  post(
    base,
    '/health/payments',
    { applicationId, kind: 'deposit', amount, method: 'card' },
    bearer(a.accessToken),
  );
const read = (a: Account, path: string) => get(base, path, bearer(a.accessToken));

async function webhook(reference: string, key = process.env.PAYSTACK_SECRET_KEY!) {
  const body = JSON.stringify({ event: 'charge.success', data: { reference } });
  const res = await fetch(`${base}/webhooks/paystack`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-paystack-signature': createHmac('sha512', key).update(body).digest('hex'),
    },
    body,
  });
  return res.status;
}
const success: Verified = { status: 'success', amount: 15_000_000, currency: 'NGN' };

describe('deposit payments', () => {
  it('charges in kobo to the hospital, once, and confirms through the webhook', async () => {
    const { patient, id } = await setUp();
    const first = paymentSchema.parse((await pay(patient, id)).body);
    assert.equal(first.status, 'pending');
    assert.equal(started[0]!.amount, 15_000_000);
    assert.equal(started[0]!.subaccount, 'ACCT_test');
    assert.equal((await pay(patient, id)).body.reference, first.reference);
    assert.equal(started.length, 1);

    answer = success;
    assert.equal(await webhook(first.reference), 200);
    assert.equal(await webhook(first.reference), 200);
    const application = applicationSchema.parse(
      (await read(patient, `/health/applications/${id}`)).body,
    );
    assert.equal(application.status, 'ready_for_settlement');
    assert.equal(application.deposit!.amount, 150_000);
  });

  it('does not trust a forged webhook or an unpaid charge', async () => {
    const { patient, id } = await setUp();
    const payment = paymentSchema.parse((await pay(patient, id)).body);
    assert.equal(await webhook(payment.reference, 'wrong-key'), 401);
    answer = { ...success, status: 'abandoned' };
    assert.equal(await webhook(payment.reference), 200);
    assert.equal((await read(patient, `/health/payments/${payment.id}`)).body.status, 'pending');
  });

  it('flags a wrong amount and leaves the deposit unpaid', async () => {
    const { patient, id } = await setUp();
    const payment = paymentSchema.parse((await pay(patient, id)).body);
    answer = { ...success, amount: 100 };
    await webhook(payment.reference);
    const { rows } = await pool.query('select status, needs_attention from payments');
    assert.deepEqual(rows, [{ status: 'pending', needs_attention: true }]);
  });

  it('flags money that arrives after the request was cancelled', async () => {
    const { patient, id } = await setUp();
    const payment = paymentSchema.parse((await pay(patient, id)).body);
    await post(base, `/health/applications/${id}/cancel`, {}, bearer(patient.accessToken));
    answer = success;
    await webhook(payment.reference);
    const { rows } = await pool.query('select status, needs_attention from payments');
    assert.deepEqual(rows, [{ status: 'confirmed', needs_attention: true }]);
    assert.equal((await read(patient, `/health/applications/${id}`)).body.status, 'cancelled');
  });

  it('refuses a wrong amount, a stranger, and a hospital with no account', async () => {
    const { patient, id } = await setUp(null);
    assert.equal((await pay(patient, id, 100)).status, 400);
    assert.equal((await pay(patient, id)).status, 409);
    assert.equal((await pay(await createAccount(base), id)).status, 404);
    assert.equal(started.length, 0);
  });
});
