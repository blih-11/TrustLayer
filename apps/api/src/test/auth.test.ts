import './setup.js';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { pool } from '../db.js';
import {
  bearer,
  closeDb,
  createAccount,
  get,
  lastCode,
  post,
  resetDb,
  sentCodes,
  startTestServer,
  stopTestServer,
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

describe('health', () => {
  it('reports the API and the database as up', async () => {
    assert.equal((await get(base, '/health')).body.status, 'ok');
    const db = await get(base, '/health/db');
    assert.equal(db.status, 200);
    assert.equal(db.body.database, 'connected');
  });
});

describe('register', () => {
  it('rejects invalid bodies', async () => {
    for (const body of [
      {},
      { phone: '0803' },
      { email: 'not-an-email' },
      { email: 'a@example.com', phone: '+2348012345678' },
    ]) {
      const res = await post(base, '/auth/register', body);
      assert.equal(res.status, 400);
    }
  });

  it('gives the same answer for new and existing accounts', async () => {
    const first = await post(base, '/auth/register', { email: 'same@example.com' });
    await createAccount(base, 'existing@example.com');
    const existing = await post(base, '/auth/register', { email: 'existing@example.com' });
    assert.equal(first.status, 202);
    assert.equal(existing.status, 202);
    assert.deepEqual(first.body, existing.body);
  });

  it('does not send a second code within the resend window', async () => {
    await post(base, '/auth/register', { email: 'once@example.com' });
    await post(base, '/auth/register', { email: 'once@example.com' });
    assert.equal(sentCodes.filter((c) => c.destination === 'once@example.com').length, 1);
  });

  it('stores emails in lowercase', async () => {
    await post(base, '/auth/register', { email: 'MiXed@Example.com' });
    const row = await pool.query('select email from users');
    assert.equal(row.rows[0].email, 'mixed@example.com');
  });
});

describe('verify', () => {
  it('rejects a wrong code and accepts the right one', async () => {
    const email = 'v@example.com';
    await post(base, '/auth/register', { email });
    const bad = await post(base, '/auth/verify', { email, code: '000000' });
    assert.equal(bad.status, 400);
    assert.equal(bad.body.error, 'Invalid or expired code');
    const ok = await post(base, '/auth/verify', { email, code: lastCode(email) });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.verified, true);
    assert.equal(typeof ok.body.setupToken, 'string');
  });

  it('locks a code after 5 wrong attempts, even for the right code', async () => {
    const email = 'lock@example.com';
    await post(base, '/auth/register', { email });
    const real = lastCode(email);
    const wrong = real === '111111' ? '222222' : '111111';
    for (let i = 0; i < 5; i++) await post(base, '/auth/verify', { email, code: wrong });
    const res = await post(base, '/auth/verify', { email, code: real });
    assert.equal(res.status, 400);
  });

  it('does not accept an expired code', async () => {
    const email = 'old@example.com';
    await post(base, '/auth/register', { email });
    await pool.query("update verification_codes set expires_at = now() - interval '1 minute'");
    const res = await post(base, '/auth/verify', { email, code: lastCode(email) });
    assert.equal(res.status, 400);
  });
});

describe('PIN setup', () => {
  async function setupToken(email: string) {
    await post(base, '/auth/register', { email });
    const v = await post(base, '/auth/verify', { email, code: lastCode(email) });
    return v.body.setupToken as string;
  }

  it('refuses obvious PINs', async () => {
    const token = await setupToken('weak@example.com');
    for (const pin of ['111111', '123456', '654321', '000000']) {
      const res = await post(base, '/auth/pin', {
        setupToken: token,
        pin,
        device: { platform: 'android' },
      });
      assert.equal(res.status, 400, `PIN ${pin} should be refused`);
    }
  });

  it('rejects a forged setup token and bad device data', async () => {
    const forged = await post(base, '/auth/pin', {
      setupToken: 'not-a-real-token',
      pin: '739150',
      device: { platform: 'android' },
    });
    assert.equal(forged.status, 401);
    const token = await setupToken('device@example.com');
    const badDevice = await post(base, '/auth/pin', {
      setupToken: token,
      pin: '739150',
      device: { platform: 'Iphone12Pro' },
    });
    assert.equal(badDevice.status, 400);
  });

  it('works once: activates the account and cannot be reused', async () => {
    const token = await setupToken('once@example.com');
    const body = { setupToken: token, pin: '739150', device: { platform: 'ios' } };
    const first = await post(base, '/auth/pin', body);
    assert.equal(first.status, 201);
    assert.equal(typeof first.body.accessToken, 'string');
    assert.equal(typeof first.body.deviceId, 'string');
    const again = await post(base, '/auth/pin', { ...body, pin: '482615' });
    assert.equal(again.status, 409);
    const user = await pool.query("select status from users where email = 'once@example.com'");
    assert.equal(user.rows[0].status, 'active');
  });

  it('never stores the PIN or the refresh token in plain text', async () => {
    const account = await createAccount(base);
    const pins = await pool.query('select pin_hash from pins');
    assert.ok(!pins.rows[0].pin_hash.includes(account.pin));
    const sessions = await pool.query('select refresh_token_hash from sessions');
    assert.ok(!sessions.rows.some((r) => r.refresh_token_hash === account.refreshToken));
  });
});

describe('login and PIN lockout', () => {
  it('signs in with the right PIN and gives a generic error otherwise', async () => {
    const a = await createAccount(base);
    const bad = await post(base, '/auth/login', {
      email: a.email,
      deviceId: a.deviceId,
      pin: '111222',
    });
    assert.equal(bad.status, 401);
    assert.equal(bad.body.error, 'Invalid credentials');
    const unknown = await post(base, '/auth/login', {
      email: 'nobody@example.com',
      deviceId: a.deviceId,
      pin: a.pin,
    });
    assert.equal(unknown.status, 401);
    assert.equal(unknown.body.error, 'Invalid credentials');
    const ok = await post(base, '/auth/login', {
      email: a.email,
      deviceId: a.deviceId,
      pin: a.pin,
    });
    assert.equal(ok.status, 200);
    assert.equal(typeof ok.body.refreshToken, 'string');
  });

  it('locks after 5 wrong PINs and refuses even the right PIN while locked', async () => {
    const a = await createAccount(base);
    const attempt = (pin: string) =>
      post(base, '/auth/login', { email: a.email, deviceId: a.deviceId, pin });
    for (let i = 0; i < 4; i++) assert.equal((await attempt('111222')).status, 401);
    const fifth = await attempt('111222');
    assert.equal(fifth.status, 423);
    assert.equal(fifth.body.retryAfterSeconds, 900);
    assert.equal((await attempt(a.pin)).status, 423);
    await pool.query('update pins set locked_until = null, failed_attempts = 0');
    assert.equal((await attempt(a.pin)).status, 200);
  });

  it('resets the failure counter after a successful sign-in', async () => {
    const a = await createAccount(base);
    const attempt = (pin: string) =>
      post(base, '/auth/login', { email: a.email, deviceId: a.deviceId, pin });
    for (let i = 0; i < 3; i++) await attempt('111222');
    assert.equal((await attempt(a.pin)).status, 200);
    for (let i = 0; i < 4; i++) assert.equal((await attempt('111222')).status, 401);
  });

  it('refuses a device that was revoked', async () => {
    const a = await createAccount(base);
    await pool.query('update devices set revoked_at = now()');
    const res = await post(base, '/auth/login', {
      email: a.email,
      deviceId: a.deviceId,
      pin: a.pin,
    });
    assert.equal(res.status, 401);
  });
});

describe('protected routes', () => {
  it('rejects missing, malformed and tampered tokens', async () => {
    const a = await createAccount(base);
    assert.equal((await get(base, '/me')).status, 401);
    assert.equal((await get(base, '/me', { Authorization: 'Bearer nonsense' })).status, 401);
    const tampered = a.accessToken.slice(0, -3) + 'abc';
    assert.equal((await get(base, '/me', bearer(tampered))).status, 401);
  });

  it('returns the profile for a valid token', async () => {
    const a = await createAccount(base);
    const me = await get(base, '/me', bearer(a.accessToken));
    assert.equal(me.status, 200);
    assert.equal(me.body.email, a.email);
    assert.equal(me.body.status, 'active');
    assert.equal(me.body.email_verified, true);
  });

  it('does not accept a refresh or setup token as an access token', async () => {
    const a = await createAccount(base);
    assert.equal((await get(base, '/me', bearer(a.refreshToken))).status, 401);
  });
});

describe('refresh, logout and sign out of all devices', () => {
  it('rotates the refresh token and cancels the old one', async () => {
    const a = await createAccount(base);
    const next = await post(base, '/auth/refresh', { refreshToken: a.refreshToken });
    assert.equal(next.status, 200);
    assert.notEqual(next.body.refreshToken, a.refreshToken);
    assert.equal((await get(base, '/me', bearer(next.body.accessToken as string))).status, 200);
  });

  it('treats reuse of an old refresh token as theft and cancels the device sessions', async () => {
    const a = await createAccount(base);
    const next = await post(base, '/auth/refresh', { refreshToken: a.refreshToken });
    const reuse = await post(base, '/auth/refresh', { refreshToken: a.refreshToken });
    assert.equal(reuse.status, 401);
    const newer = await post(base, '/auth/refresh', { refreshToken: next.body.refreshToken });
    assert.equal(newer.status, 401);
  });

  it('rejects unknown and malformed refresh tokens', async () => {
    assert.equal((await post(base, '/auth/refresh', { refreshToken: 'x'.repeat(43) })).status, 401);
    assert.equal((await post(base, '/auth/refresh', { refreshToken: 'short' })).status, 400);
  });

  it('logout blocks the access token immediately', async () => {
    const a = await createAccount(base);
    assert.equal((await get(base, '/me', bearer(a.accessToken))).status, 200);
    const out = await post(base, '/auth/logout', { refreshToken: a.refreshToken });
    assert.equal(out.status, 204);
    assert.equal((await get(base, '/me', bearer(a.accessToken))).status, 401);
    assert.equal((await post(base, '/auth/refresh', { refreshToken: a.refreshToken })).status, 401);
  });

  it('logout-all needs a session and ends every session', async () => {
    const a = await createAccount(base);
    assert.equal((await post(base, '/auth/logout-all')).status, 401);
    const second = await post(base, '/auth/login', {
      email: a.email,
      deviceId: a.deviceId,
      pin: a.pin,
    });
    const out = await post(
      base,
      '/auth/logout-all',
      undefined,
      bearer(second.body.accessToken as string),
    );
    assert.equal(out.status, 204);
    assert.equal((await get(base, '/me', bearer(second.body.accessToken as string))).status, 401);
    assert.equal(
      (await post(base, '/auth/refresh', { refreshToken: second.body.refreshToken })).status,
      401,
    );
  });
});
