import './setup.js';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { deviceSchema } from '@trustlayer/types';
import { pool } from '../db.js';
import {
  bearer,
  call,
  closeDb,
  createAccount,
  get,
  phone2,
  post,
  resetDb,
  startTestServer,
  stopTestServer,
  verifyAgain,
  type Account,
} from './helpers.js';

let server: Server;
let base = '';
before(async () => {
  ({ server, base } = await startTestServer());
});
after(async () => {
  await stopTestServer(server);
  await resetDb();
  await closeDb();
});
beforeEach(resetDb);

const stepUp = (a: Account, pin: string) =>
  post(base, '/auth/step-up', { pin }, bearer(a.accessToken));
const change = (a: Account, currentPin: string, newPin: string) =>
  post(base, '/auth/pin/change', { currentPin, newPin }, bearer(a.accessToken));
const remove = (a: Account, id: string) =>
  call(base, 'GET', '/me/devices', undefined, bearer(a.accessToken)).then(() =>
    fetch(`${base}/me/devices/${id}`, { method: 'DELETE', headers: bearer(a.accessToken) }),
  );

async function secondPhone(a: Account) {
  const { setupToken } = await verifyAgain(base, a.email);
  const res = await post(base, '/auth/device', { setupToken, pin: a.pin, device: phone2 });
  return { ...a, ...(res.body as { accessToken: string; deviceId: string }) };
}

describe('PIN step-up and change', () => {
  it('locks after five wrong PINs', async () => {
    const a = await createAccount(base);
    for (let i = 0; i < 4; i++) assert.equal((await stepUp(a, '000111')).status, 401);
    assert.equal((await stepUp(a, '000111')).status, 423);
    assert.equal((await stepUp(a, a.pin)).status, 423);
  });

  it('changes the PIN and signs out the other phone', async () => {
    const a = await createAccount(base);
    const b = await secondPhone(a);
    assert.equal((await change(a, '000111', '584213')).status, 401);
    assert.equal((await change(a, a.pin, '111111')).status, 400);
    assert.equal((await change(a, a.pin, '584213')).status, 204);
    assert.equal((await get(base, '/me', bearer(a.accessToken))).status, 200);
    assert.equal((await get(base, '/me', bearer(b.accessToken))).status, 401);
    assert.equal((await stepUp(a, a.pin)).status, 401);
    assert.equal((await stepUp(a, '584213')).status, 204);
  });
});

describe('devices', () => {
  it('lists devices and removes another one, ending its sessions', async () => {
    const a = await createAccount(base);
    const b = await secondPhone(a);
    const res = await fetch(`${base}/me/devices`, { headers: bearer(a.accessToken) });
    const list = deviceSchema.array().parse(await res.json());
    assert.equal(list.length, 2);
    assert.equal(list.find((d) => d.current)?.id, a.deviceId);
    assert.equal((await remove(a, a.deviceId)).status, 409);
    assert.equal((await remove(a, b.deviceId)).status, 204);
    assert.equal((await get(base, '/me', bearer(b.accessToken))).status, 401);
  });

  it('will not touch another account’s device', async () => {
    const a = await createAccount(base);
    const other = await createAccount(base);
    assert.equal((await remove(a, other.deviceId)).status, 404);
  });
});

describe('daily code cap', () => {
  it('stops after eight codes to one address, even across new codes', async () => {
    const body = { email: 'cap@example.com' };
    for (let i = 0; i < 8; i++) {
      assert.equal((await post(base, '/auth/register', body)).status, 202);
      await pool.query("update verification_codes set created_at = now() - interval '5 minutes'");
    }
    assert.equal((await post(base, '/auth/register', body)).status, 429);
  });
});
