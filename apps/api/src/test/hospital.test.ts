import './setup.js';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import {
  hospitalAccess as shared,
  hospitalLoginResponseSchema,
  hospitalStaffSchema,
} from '@trustlayer/types';
import { pool } from '../db.js';
import { hospitalAccess } from '../modules/hospital/access.js';
import { hashPin } from '../modules/identity/pin.js';
import { setMailer } from '../modules/notifications/mailer.js';
import {
  bearer,
  closeDb,
  createAccount,
  get,
  post,
  resetDb,
  startTestServer,
  stopTestServer,
} from './helpers.js';

let server: Server;
let base = '';
let inviteToken = '';
const password = 'TrustLayer1';

setMailer(async (_to, _subject, text) => {
  inviteToken = /#token=(\S+)/.exec(text)![1]!;
});

const clear = async () => {
  await resetDb();
  await pool.query('truncate hospitals cascade');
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

async function hospital(email: string, role = 'administrator') {
  const h = await pool.query<{ id: string }>(
    `insert into hospitals (name, category, city, area, address, hours)
     values ($1, 'Clinic', 'Lagos', 'Lekki', '1 Road', 'Always') returning id`,
    [email],
  );
  const s = await pool.query<{ id: string }>(
    `insert into hospital_staff (hospital_id, name, email, role, status, password_hash)
     values ($1, 'Ada Admin', $2, $3, 'active', $4) returning id`,
    [h.rows[0]!.id, email, role, await hashPin(password)],
  );
  return s.rows[0]!.id;
}
const signIn = (email: string, p = password) =>
  post(base, '/hospital/auth/login', { email, password: p });
const session = async (email: string) =>
  hospitalLoginResponseSchema.parse((await signIn(email)).body);
const patch = (token: string, id: string, body: unknown) =>
  fetch(`${base}/hospital/staff/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...bearer(token) },
    body: JSON.stringify(body),
  });
const inviteStaff = (token: string, email: string) =>
  post(base, '/hospital/staff', { email, role: 'finance_officer' }, bearer(token));

describe('hospital staff', () => {
  it('uses the same role map as the portal', () => {
    assert.deepEqual(hospitalAccess, shared);
  });

  it('invites someone who then signs in, with their role enforced', async () => {
    await hospital('admin@a.example');
    const admin = await session('admin@a.example');
    const made = await inviteStaff(admin.accessToken, 'new@a.example');
    assert.equal(made.status, 201);
    assert.equal(hospitalStaffSchema.parse(made.body).status, 'invited');
    const accept = { token: inviteToken, name: 'Femi Finance', password };
    assert.equal((await post(base, '/hospital/auth/accept-invite', accept)).status, 204);
    assert.equal((await post(base, '/hospital/auth/accept-invite', accept)).status, 401);
    const finance = await session('new@a.example');
    assert.equal((await get(base, '/hospital/staff', bearer(finance.accessToken))).status, 403);
    assert.equal((await get(base, '/hospital/me', bearer(finance.accessToken))).status, 200);
  });

  it('keeps hospitals apart and protects your own access', async () => {
    const ownId = await hospital('admin@a.example');
    const otherId = await hospital('admin@b.example');
    const { accessToken } = await session('admin@a.example');
    assert.equal((await patch(accessToken, otherId, { status: 'disabled' })).status, 404);
    assert.equal((await patch(accessToken, ownId, { status: 'disabled' })).status, 409);
    const noBranch = { email: 'desk@a.example', role: 'front_desk' };
    assert.equal((await post(base, '/hospital/staff', noBranch, bearer(accessToken))).status, 400);
  });

  it('signs a disabled person out at once', async () => {
    await hospital('admin@a.example');
    const admin = await session('admin@a.example');
    await inviteStaff(admin.accessToken, 'new@a.example');
    await post(base, '/hospital/auth/accept-invite', {
      token: inviteToken,
      name: 'Femi',
      password,
    });
    const finance = await session('new@a.example');
    await patch(admin.accessToken, finance.staff.id, { status: 'disabled' });
    assert.equal((await get(base, '/hospital/me', bearer(finance.accessToken))).status, 401);
    assert.equal((await signIn('new@a.example')).status, 403);
  });

  it('never accepts a patient token, or a staff token as a patient', async () => {
    await hospital('admin@a.example');
    const staff = await session('admin@a.example');
    const patient = await createAccount(base);
    assert.equal((await get(base, '/hospital/me', bearer(patient.accessToken))).status, 401);
    assert.equal((await get(base, '/me', bearer(staff.accessToken))).status, 401);
  });

  it('rotates refresh tokens and locks after five wrong passwords', async () => {
    await hospital('admin@a.example');
    const { refreshToken } = await session('admin@a.example');
    const renew = () => post(base, '/hospital/auth/refresh', { refreshToken });
    assert.equal((await renew()).status, 200);
    assert.equal((await renew()).status, 401);
    for (let i = 0; i < 4; i++) {
      assert.equal((await signIn('admin@a.example', 'wrong')).status, 401);
    }
    assert.equal((await signIn('admin@a.example', 'wrong')).status, 423);
    assert.equal((await signIn('admin@a.example')).status, 423);
  });
});
