import './setup.js';
import { randomBytes } from 'node:crypto';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { applicationSchema } from '@trustlayer/types';
import { pool } from '../db.js';
import { makeOffer } from '../modules/health/offer.js';
import {
  bearer,
  call,
  closeDb,
  createAccount,
  get,
  resetDb,
  startTestServer,
  stopTestServer,
} from './helpers.js';

process.env.REVIEW_API_KEY = randomBytes(32).toString('hex');
process.env.LENDER_API_KEY = randomBytes(32).toString('hex');

let server: Server;
let base = '';
const clear = async () => {
  await pool.query(
    'truncate lender_payments, payments, health_decisions, health_applications, hospitals cascade',
  );
  await resetDb();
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

/** A request whose 150,000 deposit is paid, waiting for the lender's 350,000. */
async function setUp() {
  const patient = await createAccount(base);
  const one = async (sql: string, params: unknown[]) =>
    (await pool.query<{ id: string }>(`${sql} returning id`, params)).rows[0]!.id;
  const hospital = await one(
    `insert into hospitals (name, category, city, area, address, hours)
     values ('H', 'Clinic', 'Lagos', 'Lekki', '1 Road', 'Always')`,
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
        patient_label, masked_phone, status, offer)
     select 'HF-2026-0001', u.id, $2, $3, $4, 'Surgery', 500000, 'P', '1234',
            'ready_for_settlement', $5
     from users u where u.email = $1`,
    [patient.email, hospital, branch, staff, JSON.stringify(makeOffer(500_000, 20_000, 4))],
  );
  return { patient, id };
}

const send = (party: 'lender' | 'review', id: string, path: string, body: unknown) =>
  call(base, 'POST', `/internal/${party}/applications/${id}/${path}`, body, {
    'x-api-key': process.env[party === 'lender' ? 'LENDER_API_KEY' : 'REVIEW_API_KEY']!,
  });
const paid = { officer: 'Lanre', amount: 350_000, bankReference: 'NIP-0001' };
const seen = { reviewer: 'Rita', received: true };

describe('settlement', () => {
  it('needs the lender and then a second person, and then shows the plan', async () => {
    const { patient, id } = await setUp();
    assert.equal((await send('review', id, 'settlement', seen)).status, 409);
    assert.equal((await send('lender', id, 'payment', { ...paid, amount: 1 })).status, 400);
    assert.equal((await send('lender', id, 'payment', paid)).status, 204);
    assert.equal((await send('lender', id, 'payment', paid)).status, 409);
    const self = { reviewer: 'lanre', received: true };
    assert.equal((await send('review', id, 'settlement', self)).status, 409);
    assert.equal((await send('review', id, 'settlement', seen)).status, 204);

    const res = await get(base, `/health/applications/${id}`, bearer(patient.accessToken));
    const application = applicationSchema.parse(res.body);
    assert.equal(application.status, 'settled');
    assert.ok(application.settledAt);
    assert.equal(application.plan!.total, 370_000);
    assert.equal(application.plan!.instalments.length, 4);
  });

  it('goes back to waiting if the money did not arrive', async () => {
    const { id } = await setUp();
    await send('lender', id, 'payment', paid);
    assert.equal(
      (await send('review', id, 'settlement', { ...seen, received: false })).status,
      204,
    );
    assert.equal((await send('lender', id, 'payment', paid)).status, 204);
  });

  it('will not settle while a patient payment is flagged', async () => {
    const { id } = await setUp();
    await pool.query(
      `insert into payments (application_id, reference, kind, amount, method, needs_attention)
       values ($1, 'X', 'deposit', 1, 'card', true)`,
      [id],
    );
    await send('lender', id, 'payment', paid);
    assert.equal((await send('review', id, 'settlement', seen)).status, 409);
  });
});
