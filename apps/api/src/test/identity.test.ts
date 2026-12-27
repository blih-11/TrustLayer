import './setup.js';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import {
  bvnStartResponseSchema,
  identityStatusSchema,
  ninLookupResponseSchema,
} from '@trustlayer/types';
import { pool } from '../db.js';
import {
  bearer,
  closeDb,
  createAccount,
  get,
  lastCode,
  post,
  resetDb,
  startTestServer,
  stopTestServer,
  type Account,
} from './helpers.js';

let server: Server;
let base = '';
const BVN_PHONE = '+2348000000000';
const NIN = '12345678900';
const BVN = '22345678900';

before(async () => {
  ({ server, base } = await startTestServer());
});
after(async () => {
  await stopTestServer(server);
  await resetDb();
  await closeDb();
});
beforeEach(resetDb);

const send = (a: Account, path: string, body: unknown) =>
  post(base, `/identity${path}`, body, bearer(a.accessToken));
const status = async (a: Account) =>
  identityStatusSchema.parse((await get(base, '/identity', bearer(a.accessToken))).body);

async function verifyNin(a: Account, nin = NIN) {
  ninLookupResponseSchema.parse((await send(a, '/nin', { nin })).body);
  await send(a, '/nin/confirm', { confirmed: true });
}
async function verifyBoth(a: Account, bvn = BVN) {
  await verifyNin(a);
  bvnStartResponseSchema.parse((await send(a, '/bvn', { bvn })).body);
  return send(a, '/bvn/verify', { code: lastCode(BVN_PHONE) });
}

describe('identity', () => {
  it('needs a signed-in user', async () => {
    assert.equal((await get(base, '/identity')).status, 401);
    assert.equal((await post(base, '/identity/nin', { nin: NIN })).status, 401);
  });

  it('goes from basic to full access, without storing the numbers', async () => {
    const a = await createAccount(base);
    assert.deepEqual(await status(a), { access: 'basic', nin: 'not_started', bvn: 'not_started' });
    assert.equal((await verifyBoth(a)).status, 200);
    assert.deepEqual(await status(a), { access: 'full', nin: 'verified', bvn: 'verified' });
    const stored = JSON.stringify((await pool.query('select * from identity_checks')).rows);
    assert.ok(!stored.includes(NIN) && !stored.includes(BVN));
  });

  it('handles bad, unknown and unavailable numbers', async () => {
    const a = await createAccount(base);
    assert.equal((await send(a, '/nin', { nin: '123' })).status, 400);
    assert.equal((await send(a, '/nin', { nin: '12345678901' })).status, 404);
    assert.equal((await send(a, '/nin', { nin: '12345678909' })).status, 503);
    assert.equal((await status(a)).nin, 'not_started');
  });

  it('lets the person reject the details, and needs a NIN before a BVN', async () => {
    const a = await createAccount(base);
    assert.equal((await send(a, '/bvn', { bvn: BVN })).status, 409);
    assert.equal((await send(a, '/nin/confirm', { confirmed: true })).status, 409);
    await send(a, '/nin', { nin: NIN });
    await send(a, '/nin/confirm', { confirmed: false });
    assert.equal((await status(a)).nin, 'failed');
  });

  it('sends a mismatched name to review', async () => {
    const a = await createAccount(base);
    await verifyBoth(a, '22345678902');
    assert.deepEqual(await status(a), { access: 'in_review', nin: 'verified', bvn: 'in_review' });
    assert.equal((await send(a, '/bvn', { bvn: BVN })).status, 409);
  });

  it('sends an identity already used elsewhere to review', async () => {
    await verifyBoth(await createAccount(base));
    const second = await createAccount(base);
    await verifyBoth(second);
    assert.equal((await status(second)).access, 'in_review');
  });

  it('locks the code after five wrong tries', async () => {
    const a = await createAccount(base);
    await verifyNin(a);
    await send(a, '/bvn', { bvn: BVN });
    const code = lastCode(BVN_PHONE);
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) {
      assert.equal((await send(a, '/bvn/verify', { code: wrong })).status, 400);
    }
    assert.equal((await send(a, '/bvn/verify', { code })).status, 400);
    assert.equal((await send(a, '/bvn', { bvn: BVN })).status, 429); // resend wait
  });

  it('limits lookups, even when sent in parallel', async () => {
    const a = await createAccount(base);
    const results = await Promise.all(
      Array.from({ length: 8 }, () => send(a, '/nin', { nin: '12345678901' })),
    );
    assert.equal(results.filter((r) => r.status === 404).length, 5);
    assert.equal(results.filter((r) => r.status === 429).length, 3);
  });
});
