import './setup.js';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { loginResponseSchema, verifyResponseSchema } from '@trustlayer/types';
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

const email = 'web@example.com';
const password = 'Trustlayer2026!';
const login = (p = password) => post(base, '/auth/login/password', { email, password: p });
const age = () =>
  pool.query("update verification_codes set created_at = now() - interval '5 minutes'");

async function verify() {
  const res = await post(base, '/auth/verify', { email, code: lastCode(email) });
  return verifyResponseSchema.parse(res.body).setupToken;
}
async function signUp() {
  await post(base, '/auth/register', { email, password });
  return verify();
}
const webSession = async (setupToken: string) => {
  const res = await post(base, '/auth/web-session', { setupToken });
  return loginResponseSchema.parse(res.body).accessToken;
};

describe('password and web sign-in', () => {
  it('signs up, signs in by password and opens a web session', async () => {
    const access = await webSession(await signUp());
    assert.equal((await get(base, '/me', bearer(access))).status, 200);
    const again = await login();
    assert.equal(again.status, 200);
    await webSession(String(again.body.setupToken));
  });

  it('does not save a password before the code is verified', async () => {
    await post(base, '/auth/register', { email, password });
    assert.equal((await login()).status, 401);
  });

  it('keeps neither password when two requests disagree', async () => {
    await post(base, '/auth/register', { email, password: 'Attacker-pass-1' });
    await post(base, '/auth/register', { email, password });
    await verify();
    assert.equal((await login('Attacker-pass-1')).status, 401);
  });

  it('cannot add a password to an existing PIN account by registering again', async () => {
    const a = await createAccount(base, email);
    await age();
    await post(base, '/auth/register', { email: a.email, password });
    await verify();
    assert.equal((await login()).status, 401);
  });

  it('locks after five wrong passwords', async () => {
    await signUp();
    for (let i = 0; i < 4; i++) assert.equal((await login('wrong')).status, 401);
    assert.equal((await login('wrong')).status, 423);
    assert.equal((await login()).status, 423);
  });

  it('resets with a code, signs out, and refuses a password-only token', async () => {
    const access = await webSession(await signUp());
    const byPassword = String((await login()).body.setupToken);
    const next = 'Another-pass-99';
    const refused = await post(base, '/auth/password/reset', {
      setupToken: byPassword,
      password: next,
    });
    assert.equal(refused.status, 401);
    await age();
    await post(base, '/auth/password/forgot', { email });
    const reset = await post(base, '/auth/password/reset', {
      setupToken: await verify(),
      password: next,
    });
    assert.equal(reset.status, 204);
    assert.equal((await get(base, '/me', bearer(access))).status, 401);
    assert.equal((await login()).status, 401);
    assert.equal((await login(next)).status, 200);
  });

  it('says the same for an unknown address and sends nothing', async () => {
    const res = await post(base, '/auth/password/forgot', { email: 'nobody@example.com' });
    assert.equal(res.status, 202);
    assert.equal(sentCodes.length, 0);
  });

  it('lets a web-only account create a PIN later', async () => {
    await webSession(await signUp());
    const setupToken = String((await login()).body.setupToken);
    const res = await post(base, '/auth/pin', {
      setupToken,
      pin: '739150',
      device: { platform: 'ios' },
    });
    assert.equal(res.status, 201);
  });
});
