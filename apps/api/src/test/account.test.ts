import './setup.js';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import {
  consentListSchema,
  consentSchema,
  enrollmentsSchema,
  profileSchema,
} from '@trustlayer/types';
import { pool } from '../db.js';
import {
  closeDb,
  createAccount,
  resetDb,
  startTestServer,
  stopTestServer,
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
  await pool.query('truncate consent_events');
  await closeDb();
});
beforeEach(async () => {
  await resetDb();
  await pool.query('truncate consent_events');
});

type Res = { status: number; body: unknown };

async function send(
  method: 'GET' | 'POST' | 'PATCH' | 'PUT',
  path: string,
  account?: Account,
  body?: unknown,
): Promise<Res> {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(account ? { Authorization: `Bearer ${account.accessToken}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

const asRecord = (r: Res) => r.body as Record<string, unknown>;

describe('everything needs a signed-in user', () => {
  it('refuses requests without a token', async () => {
    const calls: Array<[Parameters<typeof send>[0], string, unknown?]> = [
      ['GET', '/me/profile'],
      ['PATCH', '/me/profile', { firstName: 'A' }],
      ['GET', '/me/enrollments'],
      ['POST', '/me/enrollments/credit'],
      ['GET', '/consents'],
      ['PUT', '/consents/documents', { granted: true }],
    ];
    for (const [method, path, body] of calls) {
      assert.equal((await send(method, path, undefined, body)).status, 401, `${method} ${path}`);
    }
  });
});

describe('profile', () => {
  it('is empty until it is saved', async () => {
    const a = await createAccount(base);
    const res = await send('GET', '/me/profile', a);
    assert.equal(res.status, 200);
    assert.equal(res.body, null);
  });

  it('creates, reads and updates a profile, matching the shared contract', async () => {
    const a = await createAccount(base);
    const created = await send('PATCH', '/me/profile', a, {
      firstName: '  Adaeze ',
      lastName: 'Okafor',
      dateOfBirth: '1992-03-12',
    });
    assert.equal(created.status, 200);
    assert.deepEqual(created.body, {
      firstName: 'Adaeze',
      lastName: 'Okafor',
      dateOfBirth: '1992-03-12',
    });
    assert.ok(profileSchema.safeParse(created.body).success);

    // A partial update keeps everything else.
    const updated = await send('PATCH', '/me/profile', a, { email: 'Adaeze@Example.COM' });
    assert.equal(updated.status, 200);
    assert.deepEqual(updated.body, {
      firstName: 'Adaeze',
      lastName: 'Okafor',
      dateOfBirth: '1992-03-12',
      email: 'adaeze@example.com',
    });
    assert.deepEqual((await send('GET', '/me/profile', a)).body, updated.body);

    const renamed = await send('PATCH', '/me/profile', a, { lastName: "O'Neil-Okafor" });
    assert.equal(asRecord(renamed).lastName, "O'Neil-Okafor");
    assert.equal(asRecord(renamed).firstName, 'Adaeze');
  });

  it('needs both names before a profile can exist', async () => {
    const a = await createAccount(base);
    for (const body of [{ dateOfBirth: '1992-03-12' }, { firstName: 'Adaeze' }]) {
      const res = await send('PATCH', '/me/profile', a, body);
      assert.equal(res.status, 400);
    }
    assert.equal((await send('GET', '/me/profile', a)).body, null);
  });

  it('rejects bad input', async () => {
    const a = await createAccount(base);
    const good = { firstName: 'Adaeze', lastName: 'Okafor' };
    const bad: unknown[] = [
      {},
      { ...good, extra: 'field' },
      { ...good, firstName: '   ' },
      { ...good, firstName: 'x'.repeat(61) },
      { ...good, firstName: 'Ada\u0000eze' },
      { ...good, dateOfBirth: '1992-02-30' },
      { ...good, dateOfBirth: '1899-12-31' },
      { ...good, dateOfBirth: '2999-01-01' },
      { ...good, dateOfBirth: '12/03/1992' },
      { ...good, email: 'not-an-email' },
      { ...good, firstName: 42 },
    ];
    for (const body of bad) {
      assert.equal((await send('PATCH', '/me/profile', a, body)).status, 400, JSON.stringify(body));
    }
    assert.equal((await send('GET', '/me/profile', a)).body, null);
  });

  it('keeps each person to their own profile', async () => {
    const a = await createAccount(base, 'a@example.com');
    const b = await createAccount(base, 'b@example.com');
    await send('PATCH', '/me/profile', a, { firstName: 'Ada', lastName: 'A' });
    assert.equal((await send('GET', '/me/profile', b)).body, null);
    await send('PATCH', '/me/profile', b, { firstName: 'Bola', lastName: 'B' });
    assert.equal(asRecord(await send('GET', '/me/profile', a)).firstName, 'Ada');
  });
});

describe('enrollments', () => {
  it('starts empty and records each space once', async () => {
    const a = await createAccount(base);
    const empty = await send('GET', '/me/enrollments', a);
    assert.deepEqual(empty.body, { credit: null, health: null });

    const credit = await send('POST', '/me/enrollments/credit', a);
    assert.equal(credit.status, 200);
    assert.ok(enrollmentsSchema.safeParse(credit.body).success);
    const first = asRecord(credit).credit as string;
    assert.match(first, /^\d{4}-\d{2}-\d{2}T/);
    assert.equal(asRecord(credit).health, null);

    // Doing it again keeps the original time.
    const again = await send('POST', '/me/enrollments/credit', a);
    assert.equal(asRecord(again).credit, first);

    const health = await send('POST', '/me/enrollments/health', a);
    assert.equal(asRecord(health).credit, first);
    assert.equal(typeof asRecord(health).health, 'string');
    assert.deepEqual((await send('GET', '/me/enrollments', a)).body, health.body);
  });

  it('refuses unknown spaces and keeps people apart', async () => {
    const a = await createAccount(base, 'a@example.com');
    const b = await createAccount(base, 'b@example.com');
    assert.equal((await send('POST', '/me/enrollments/loans', a)).status, 404);
    await send('POST', '/me/enrollments/health', a);
    assert.deepEqual((await send('GET', '/me/enrollments', b)).body, {
      credit: null,
      health: null,
    });
  });
});

describe('consents', () => {
  const purposes = ['identity', 'bank_transactions', 'mobile_money', 'credit_bureau', 'documents'];

  it('lists every data source with its defaults, matching the shared contract', async () => {
    const a = await createAccount(base);
    const res = await send('GET', '/consents', a);
    assert.equal(res.status, 200);
    assert.ok(consentListSchema.safeParse(res.body).success);
    const list = res.body as Array<Record<string, unknown>>;
    assert.deepEqual(
      list.map((c) => c.purpose),
      purposes,
    );
    assert.equal(list[0]?.granted, true);
    assert.equal(list[0]?.required, true);
    assert.equal(typeof list[0]?.updatedAt, 'string');
    for (const c of list.slice(1)) {
      assert.equal(c.granted, false);
      assert.equal(c.required, false);
      assert.equal(c.updatedAt, null);
    }
  });

  it('turns a data source on and off and records each change permanently', async () => {
    const a = await createAccount(base);
    const on = await send('PUT', '/consents/bank_transactions', a, { granted: true });
    assert.equal(on.status, 200);
    assert.ok(consentSchema.safeParse(on.body).success);
    assert.equal(asRecord(on).granted, true);
    assert.equal(typeof asRecord(on).updatedAt, 'string');

    const listed = (await send('GET', '/consents', a)).body as Array<Record<string, unknown>>;
    assert.equal(listed.find((c) => c.purpose === 'bank_transactions')?.granted, true);

    // Saying the same thing again changes nothing and adds no history.
    await send('PUT', '/consents/bank_transactions', a, { granted: true });
    const refused = await send('PUT', '/consents/bank_transactions', a, { granted: false });
    assert.equal(refused.status, 403);
    assert.equal((await send('POST', '/auth/step-up', a, { pin: a.pin })).status, 204);
    const off = await send('PUT', '/consents/bank_transactions', a, { granted: false });
    assert.equal(asRecord(off).granted, false);

    const events = await pool.query(
      'select purpose, granted, session_id from consent_events order by id',
    );
    assert.deepEqual(
      events.rows.map((e) => [e.purpose, e.granted]),
      [
        ['bank_transactions', true],
        ['bank_transactions', false],
      ],
    );
    assert.ok(events.rows.every((e) => typeof e.session_id === 'string'));
  });

  it('never lets identity details be switched off', async () => {
    const a = await createAccount(base);
    const off = await send('PUT', '/consents/identity', a, { granted: false });
    assert.equal(off.status, 409);
    const on = await send('PUT', '/consents/identity', a, { granted: true });
    assert.equal(on.status, 200);
    assert.equal(asRecord(on).granted, true);
    const list = (await send('GET', '/consents', a)).body as Array<Record<string, unknown>>;
    assert.equal(list[0]?.granted, true);
    assert.equal((await pool.query('select 1 from consent_events')).rowCount, 0);
  });

  it('rejects unknown sources and bad bodies', async () => {
    const a = await createAccount(base);
    assert.equal((await send('PUT', '/consents/location', a, { granted: true })).status, 404);
    for (const body of [{}, { granted: 'yes' }, { granted: true, extra: 1 }]) {
      assert.equal((await send('PUT', '/consents/documents', a, body)).status, 400);
    }
  });

  it('keeps each person to their own choices', async () => {
    const a = await createAccount(base, 'a@example.com');
    const b = await createAccount(base, 'b@example.com');
    await send('PUT', '/consents/credit_bureau', a, { granted: true });
    const listB = (await send('GET', '/consents', b)).body as Array<Record<string, unknown>>;
    assert.equal(listB.find((c) => c.purpose === 'credit_bureau')?.granted, false);
  });

  it('keeps the history even when it is attacked', async () => {
    const a = await createAccount(base);
    await send('PUT', '/consents/documents', a, { granted: true });
    for (const sql of ['update consent_events set granted = false', 'delete from consent_events']) {
      await assert.rejects(pool.query(sql), /append-only/);
    }
    // Closing an account does not erase the record of what was agreed.
    await pool.query('delete from users');
    assert.equal((await pool.query('select 1 from consent_events')).rowCount, 1);
    assert.equal((await pool.query('select 1 from consents')).rowCount, 0);
  });
});
