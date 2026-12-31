import './setup.js';
import { randomBytes } from 'node:crypto';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { applicationSchema, hospitalRequestSchema } from '@trustlayer/types';
import { pool } from '../db.js';
import { makeOffer } from '../modules/health/offer.js';
import { hashPin } from '../modules/identity/pin.js';
import {
  bearer,
  call,
  closeDb,
  createAccount,
  get,
  post,
  resetDb,
  startTestServer,
  stopTestServer,
  type Account,
} from './helpers.js';

process.env.REVIEW_API_KEY = randomBytes(32).toString('hex');
process.env.LENDER_API_KEY = randomBytes(32).toString('hex');

let server: Server;
let base = '';
const clear = async () => {
  await pool.query('truncate health_decisions, health_applications, hospitals cascade');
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

async function hospital(email: string) {
  const one = async (sql: string, params: unknown[]) =>
    (await pool.query<{ id: string }>(`${sql} returning id`, params)).rows[0]!.id;
  const h = await one(
    `insert into hospitals (name, category, city, area, address, hours)
     values ($1, 'Clinic', 'Lagos', 'Lekki', '1 Road', 'Always')`,
    [email],
  );
  const branch = await one(
    `insert into hospital_branches (hospital_id, name, address) values ($1, 'Main', '1 Road')`,
    [h],
  );
  await one(
    `insert into hospital_staff (hospital_id, name, email, role, status, password_hash)
     values ($1, 'Ada', $2, 'administrator', 'active', $3)`,
    [h, email, await hashPin('TrustLayer1')],
  );
  const login = await post(base, '/hospital/auth/login', { email, password: 'TrustLayer1' });
  return { branch, token: String(login.body.accessToken) };
}

const PHONE = '+2348031112222';

async function setUp() {
  const patient = await createAccount(base);
  await pool.query('update users set phone = $2, phone_verified_at = now() where email = $1', [
    patient.email,
    PHONE,
  ]);
  const h = await hospital('admin@a.example');
  const found = await get(base, '/hospital/patients/lookup?q=08031112222', bearer(h.token));
  const made = await post(
    base,
    '/hospital/requests',
    {
      patientId: found.body.patientId,
      patientLabel: 'Someone else',
      treatmentCategory: 'Surgery',
      branchId: h.branch,
      totalCost: 500_000,
      documents: [],
    },
    bearer(h.token),
  );
  assert.equal(made.status, 201);
  const request = hospitalRequestSchema.parse(made.body);
  assert.notEqual(request.patient.label, 'Someone else');
  return { patient, h, id: request.id };
}

const act = (a: Account, id: string, step: string, body: unknown = {}) =>
  post(base, `/health/applications/${id}/${step}`, body, bearer(a.accessToken));

async function submit(a: Account, id: string) {
  await act(a, id, 'consent', { granted: true });
  await act(a, id, 'link-profile');
  // Stands in for the NIN and BVN flow, which identity.test covers.
  await pool.query(
    `insert into identity_checks (user_id, nin_status, bvn_status)
     select id, 'verified', 'verified' from users where email = $1
     on conflict (user_id) do nothing`,
    [a.email],
  );
  // Stands in for a bank transfer, which wallet.test covers.
  await pool.query(
    `with w as (
       insert into wallets (user_id, account_number, bank_name)
       select id, '9900000001', 'Test Bank' from users where email = $1
       on conflict (user_id) do update set bank_name = excluded.bank_name returning user_id
     )
     insert into wallet_entries (user_id, amount, kind, reference)
     select user_id, 150000, 'customer_credit', 'seed-' || user_id from w
     on conflict (reference) do nothing`,
    [a.email],
  );
  return act(a, id, 'assess');
}

const decision = (party: 'review' | 'lender', id: string, body: unknown, key?: string) =>
  call(base, 'POST', `/internal/${party}/applications/${id}/decision`, body, {
    'x-api-key': key ?? process.env[party === 'review' ? 'REVIEW_API_KEY' : 'LENDER_API_KEY']!,
  });
const forward = { decision: 'forward', reviewer: 'Rita' };
const authorise = { decision: 'authorise', officer: 'Lanre', fee: 20_000, months: 4 };

describe('healthcare financing', () => {
  it('splits 30/70 and schedules amounts that add up', () => {
    const offer = makeOffer(100_001, 0, 3);
    assert.equal(offer.contribution, 30_001);
    assert.equal(offer.financed, 70_000);
    assert.equal(
      offer.schedule.reduce((total, i) => total + i.amount, 0),
      offer.totalRepay,
    );
  });

  it('goes from hospital request to signed offer, through two people', async () => {
    const { patient, h, id } = await setUp();
    assert.equal((await submit(patient, id)).body.status, 'under_review');
    // The lender cannot jump the queue, and one party's key does not work for the other.
    assert.equal((await decision('lender', id, authorise)).status, 409);
    assert.equal((await decision('review', id, forward, process.env.LENDER_API_KEY)).status, 401);
    assert.equal((await decision('review', id, forward)).status, 204);
    assert.equal((await decision('lender', id, { ...authorise, months: 12 })).status, 400);
    assert.equal((await decision('lender', id, authorise)).status, 204);

    await act(patient, id, 'offer', { accept: true });
    const signed = applicationSchema.parse((await act(patient, id, 'agreement')).body);
    assert.equal(signed.status, 'ready_for_settlement');
    assert.equal(signed.offer!.contribution, 150_000);
    assert.equal(signed.offer!.totalRepay, 370_000);

    const seen = await get(base, `/hospital/requests/${id}`, bearer(h.token));
    hospitalRequestSchema.parse(seen.body);
    assert.doesNotMatch(JSON.stringify(seen.body), /370000|Rita|Lanre/);
  });

  it('needs a verified identity before assessment', async () => {
    const { patient, id } = await setUp();
    await act(patient, id, 'consent', { granted: true });
    await act(patient, id, 'link-profile');
    assert.equal((await act(patient, id, 'assess')).status, 403);
  });

  it('keeps requests private to their patient and hospital', async () => {
    const { id } = await setUp();
    const stranger = await createAccount(base);
    assert.equal((await act(stranger, id, 'cancel')).status, 404);
    const other = await hospital('admin@b.example');
    assert.equal((await get(base, `/hospital/requests/${id}`, bearer(other.token))).status, 404);
  });

  it('refuses an expired offer and a decision after cancelling', async () => {
    const { patient, id } = await setUp();
    await submit(patient, id);
    await decision('review', id, forward);
    await decision('lender', id, authorise);
    await pool.query(
      `update health_applications set offer = jsonb_set(offer, '{expiresAt}', '"2020-01-01"')`,
    );
    assert.equal((await act(patient, id, 'offer', { accept: true })).status, 410);
    assert.equal((await act(patient, id, 'cancel')).status, 200);
    assert.equal((await decision('lender', id, authorise)).status, 409);
  });
});
