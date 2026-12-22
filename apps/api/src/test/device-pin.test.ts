import './setup.js';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import {
  loginResponseSchema,
  meResponseSchema,
  pinSetupResponseSchema,
  verifyResponseSchema,
} from '@trustlayer/types';
import { pool } from '../db.js';
import {
  bearer,
  closeDb,
  createAccount,
  get,
  lastCode,
  phone2,
  post,
  resetDb,
  startTestServer,
  stopTestServer,
  verifyAgain,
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

describe('hasPin on verify', () => {
  it('is false for a new account and true once a PIN exists', async () => {
    const email = 'new@example.com';
    await post(base, '/auth/register', { email });
    const first = await post(base, '/auth/verify', { email, code: lastCode(email) });
    assert.equal(first.body.hasPin, false);

    const a = await createAccount(base, 'has@example.com');
    const again = await verifyAgain(base, a.email);
    assert.equal(again.hasPin, true);
  });

  it('matches the contract the apps parse', async () => {
    const a = await createAccount(base);
    const again = await verifyAgain(base, a.email);
    assert.ok(verifyResponseSchema.safeParse(again.body).success);
  });
});

describe('POST /auth/device (existing account, new phone)', () => {
  it('trusts a new device with a verified code and the current PIN', async () => {
    const a = await createAccount(base);
    const { setupToken } = await verifyAgain(base, a.email);
    const res = await post(base, '/auth/device', { setupToken, pin: a.pin, device: phone2 });
    assert.equal(res.status, 201);
    assert.ok(pinSetupResponseSchema.safeParse(res.body).success, 'matches the contract');
    assert.notEqual(res.body.deviceId, a.deviceId);

    const me = await get(base, '/me', bearer(res.body.accessToken as string));
    assert.equal(me.status, 200);
    assert.ok(meResponseSchema.safeParse(me.body).success);

    const devices = await pool.query(
      'select platform, trusted_at from devices order by created_at',
    );
    assert.equal(devices.rowCount, 2);
    assert.ok(devices.rows.every((d) => d.trusted_at !== null));

    // The new phone can now sign in with its PIN like any other.
    const login = await post(base, '/auth/login', {
      email: a.email,
      deviceId: res.body.deviceId,
      pin: a.pin,
    });
    assert.equal(login.status, 200);
    assert.ok(loginResponseSchema.safeParse(login.body).success);
  });

  it('refuses a wrong PIN and does not trust the device', async () => {
    const a = await createAccount(base);
    const { setupToken } = await verifyAgain(base, a.email);
    const res = await post(base, '/auth/device', { setupToken, pin: '111222', device: phone2 });
    assert.equal(res.status, 401);
    assert.equal(res.body.error, 'Invalid credentials');
    const devices = await pool.query('select 1 from devices');
    assert.equal(devices.rowCount, 1);
  });

  it('counts wrong PINs towards the lockout and then refuses even the right PIN', async () => {
    const a = await createAccount(base);
    const { setupToken } = await verifyAgain(base, a.email);
    const attempt = (pin: string) =>
      post(base, '/auth/device', { setupToken, pin, device: phone2 });
    for (let i = 0; i < 4; i++) assert.equal((await attempt('111222')).status, 401);
    const locked = await attempt('111222');
    assert.equal(locked.status, 423);
    assert.equal(locked.body.retryAfterSeconds, 900);
    assert.equal((await attempt(a.pin)).status, 423);
    // The lock also applies to signing in on the original phone.
    const login = await post(base, '/auth/login', {
      email: a.email,
      deviceId: a.deviceId,
      pin: a.pin,
    });
    assert.equal(login.status, 423);
  });

  it('works once: the same setup token cannot trust a second device', async () => {
    const a = await createAccount(base);
    const { setupToken } = await verifyAgain(base, a.email);
    const body = { setupToken, pin: a.pin, device: phone2 };
    assert.equal((await post(base, '/auth/device', body)).status, 201);
    const again = await post(base, '/auth/device', body);
    assert.equal(again.status, 401);
    assert.equal((await pool.query('select 1 from devices')).rowCount, 2);
  });

  it('rejects a forged token, bad input and an account with no PIN', async () => {
    const forged = await post(base, '/auth/device', {
      setupToken: 'nope',
      pin: '739150',
      device: phone2,
    });
    assert.equal(forged.status, 401);
    const bad = await post(base, '/auth/device', { setupToken: 'x', pin: '12', device: phone2 });
    assert.equal(bad.status, 400);

    const email = 'nopin@example.com';
    await post(base, '/auth/register', { email });
    const v = await post(base, '/auth/verify', { email, code: lastCode(email) });
    const noPin = await post(base, '/auth/device', {
      setupToken: v.body.setupToken,
      pin: '739150',
      device: phone2,
    });
    assert.equal(noPin.status, 409);
  });
});

describe('POST /auth/pin/reset (forgot PIN)', () => {
  it('sets a new PIN, signs out every other session and starts a new one', async () => {
    const a = await createAccount(base);
    const { setupToken } = await verifyAgain(base, a.email);
    const res = await post(base, '/auth/pin/reset', {
      setupToken,
      pin: '482615',
      device: phone2,
    });
    assert.equal(res.status, 201);
    assert.ok(pinSetupResponseSchema.safeParse(res.body).success, 'matches the contract');

    // Old sessions are gone, the new one works.
    assert.equal((await get(base, '/me', bearer(a.accessToken))).status, 401);
    assert.equal((await post(base, '/auth/refresh', { refreshToken: a.refreshToken })).status, 401);
    assert.equal((await get(base, '/me', bearer(res.body.accessToken as string))).status, 200);

    // The new PIN works on both devices, the old PIN does not.
    const attempt = (deviceId: string, pin: string) =>
      post(base, '/auth/login', { email: a.email, deviceId, pin });
    assert.equal((await attempt(a.deviceId, '482615')).status, 200);
    assert.equal((await attempt(res.body.deviceId as string, a.pin)).status, 401);
  });

  it('clears a lockout, since the owner proved control of the contact', async () => {
    const a = await createAccount(base);
    const login = (pin: string) =>
      post(base, '/auth/login', { email: a.email, deviceId: a.deviceId, pin });
    for (let i = 0; i < 5; i++) await login('111222');
    assert.equal((await login(a.pin)).status, 423);

    const { setupToken } = await verifyAgain(base, a.email);
    const res = await post(base, '/auth/pin/reset', { setupToken, pin: '482615', device: phone2 });
    assert.equal(res.status, 201);
    assert.equal((await login('482615')).status, 200);
  });

  it('refuses obvious PINs without spending the setup token', async () => {
    const a = await createAccount(base);
    const { setupToken } = await verifyAgain(base, a.email);
    for (const pin of ['111111', '123456']) {
      const res = await post(base, '/auth/pin/reset', { setupToken, pin, device: phone2 });
      assert.equal(res.status, 400);
    }
    const ok = await post(base, '/auth/pin/reset', { setupToken, pin: '482615', device: phone2 });
    assert.equal(ok.status, 201);
  });

  it('works once, and never on an account without a PIN', async () => {
    const a = await createAccount(base);
    const { setupToken } = await verifyAgain(base, a.email);
    const body = { setupToken, pin: '482615', device: phone2 };
    assert.equal((await post(base, '/auth/pin/reset', body)).status, 201);
    assert.equal((await post(base, '/auth/pin/reset', { ...body, pin: '951733' })).status, 401);

    const email = 'nopin@example.com';
    await post(base, '/auth/register', { email });
    const v = await post(base, '/auth/verify', { email, code: lastCode(email) });
    const noPin = await post(base, '/auth/pin/reset', {
      setupToken: v.body.setupToken,
      pin: '482615',
      device: phone2,
    });
    assert.equal(noPin.status, 409);
  });

  it('a setup token cannot be spent on both /auth/device and /auth/pin/reset', async () => {
    const a = await createAccount(base);
    const { setupToken } = await verifyAgain(base, a.email);
    assert.equal(
      (await post(base, '/auth/device', { setupToken, pin: a.pin, device: phone2 })).status,
      201,
    );
    const reset = await post(base, '/auth/pin/reset', {
      setupToken,
      pin: '482615',
      device: phone2,
    });
    assert.equal(reset.status, 401);
  });
});
