import './setup.js';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { createNotifier } from '../modules/notifications/providers.js';
import { SendFailed, setNotifier } from '../modules/notifications/notifier.js';
import { closeDb, post, resetDb, startTestServer, stopTestServer } from './helpers.js';

const env = {
  TERMII_API_KEY: 'sms-key',
  TERMII_BASE_URL: 'https://sms.example/',
  TERMII_SENDER_ID: 'TrustLayer',
  RESEND_API_KEY: 'mail-key',
  EMAIL_FROM: 'codes@example.com',
};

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

describe('messaging providers', () => {
  it('sends SMS through Termii and email through Resend', async () => {
    const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
    const notifier = createNotifier(env, async (url, init) => {
      calls.push({ url: String(url), body: JSON.parse(String(init?.body)) });
      return new Response('{}', { status: 200 });
    });
    await notifier.sendCode('phone', '+2348012345678', '123456');
    await notifier.sendCode('email', 'a@example.com', '654321');
    assert.equal(calls[0]!.url, 'https://sms.example/api/sms/send');
    assert.equal(calls[0]!.body.to, '2348012345678');
    assert.match(String(calls[0]!.body.sms), /123456/);
    assert.equal(calls[1]!.url, 'https://api.resend.com/emails');
    assert.deepEqual(calls[1]!.body.to, ['a@example.com']);
  });

  it('reports a failure without leaking the key, number or code', async () => {
    const notifier = createNotifier(env, async () => new Response('sms-key', { status: 401 }));
    await assert.rejects(notifier.sendCode('phone', '+2348012345678', '123456'), (err) => {
      assert.ok(err instanceof SendFailed);
      assert.doesNotMatch(err.message, /sms-key|2348012345678|123456/);
      return true;
    });
  });

  it('will not start in production without both providers', () => {
    assert.throws(() => createNotifier({ NODE_ENV: 'production' }), /configured in production/);
    assert.doesNotThrow(() => createNotifier({ NODE_ENV: 'production', ...env }));
  });

  it('lets the person retry at once when a code could not be sent', async () => {
    let attempts = 0;
    setNotifier({
      async sendCode() {
        attempts += 1;
        if (attempts === 1) throw new SendFailed('down');
      },
    });
    const body = { email: 'retry@example.com' };
    assert.equal((await post(base, '/auth/register', body)).status, 503);
    assert.equal((await post(base, '/auth/register', body)).status, 202);
    assert.equal(attempts, 2);
  });
});
