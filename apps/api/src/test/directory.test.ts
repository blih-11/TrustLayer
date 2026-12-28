import './setup.js';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { hospitalSchema, uploadResponseSchema } from '@trustlayer/types';
import { pool } from '../db.js';
import {
  bearer,
  closeDb,
  createAccount,
  post,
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
  await pool.query('truncate hospitals cascade');
  await closeDb();
});
beforeEach(async () => {
  await resetDb();
  await pool.query('truncate hospitals cascade');
});

const read = (a: Account, path: string) =>
  fetch(`${base}${path}`, { headers: bearer(a.accessToken) });

async function addHospital(name: string, participating = true) {
  const { rows } = await pool.query<{ id: string }>(
    `insert into hospitals (name, category, city, area, address, hours, services, participating)
     values ($1, 'Clinic', 'Lagos', 'Lekki', '1 Road', 'Always', '{Dental}', $2) returning id`,
    [name, participating],
  );
  return rows[0]!.id;
}

describe('hospital directory', () => {
  it('shows and searches participating hospitals only', async () => {
    const a = await createAccount(base);
    const shown = await addHospital('Shown Clinic');
    const hidden = await addHospital('Hidden Clinic', false);
    const list = async (q: string) =>
      hospitalSchema.array().parse(await (await read(a, `/health/hospitals?q=${q}`)).json());
    assert.deepEqual(
      (await list('dental')).map((h) => h.id),
      [shown],
    );
    assert.equal((await list('%25')).length, 0);
    assert.equal((await read(a, `/health/hospitals/${hidden}`)).status, 404);
    assert.equal((await fetch(`${base}/health/hospitals`)).status, 401);
    assert.equal((await fetch(`${base}/health`)).status, 200);
  });

  it('limits requests to add a hospital', async () => {
    const a = await createAccount(base);
    const ask = () =>
      post(base, '/health/hospital-requests', { name: 'New', city: 'Kano' }, bearer(a.accessToken));
    for (let i = 0; i < 5; i++) assert.equal((await ask()).status, 201);
    assert.equal((await ask()).status, 429);
  });
});

const pdf = Buffer.from('%PDF-1.7 sample');

async function announce(a: Account, size = pdf.length) {
  const body = { name: 'bill.pdf', contentType: 'application/pdf', size };
  const res = await post(base, '/uploads', body, bearer(a.accessToken));
  return uploadResponseSchema.parse(res.body);
}
const send = (url: string, data: Buffer) =>
  fetch(`${base}${url}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/pdf' },
    body: new Uint8Array(data),
  });

describe('uploads', () => {
  it('stores a file once, for its owner only, and deletes it', async () => {
    const a = await createAccount(base);
    const other = await createAccount(base);
    const { fileId, uploadUrl } = await announce(a);
    assert.equal((await send(uploadUrl, pdf)).status, 204);
    assert.equal((await send(uploadUrl, pdf)).status, 400);
    const got = await read(a, `/uploads/${fileId}/content`);
    assert.deepEqual(Buffer.from(await got.arrayBuffer()), pdf);
    assert.match(got.headers.get('content-disposition') ?? '', /^attachment/);
    assert.equal((await read(other, `/uploads/${fileId}/content`)).status, 404);
    const gone = await fetch(`${base}/uploads/${fileId}`, {
      method: 'DELETE',
      headers: bearer(a.accessToken),
    });
    assert.equal(gone.status, 204);
    assert.equal((await read(a, `/uploads/${fileId}/content`)).status, 404);
  });

  it('refuses wrong types, sizes and links', async () => {
    const a = await createAccount(base);
    const bad = { name: 'x.exe', contentType: 'application/x-msdownload', size: 10 };
    assert.equal((await post(base, '/uploads', bad, bearer(a.accessToken))).status, 400);
    const first = await announce(a);
    assert.equal((await send(first.uploadUrl, Buffer.from('MZ not a pdf!!!'))).status, 400);
    assert.equal((await send(first.uploadUrl, Buffer.from('%PDF-'))).status, 400);
    assert.equal((await send(`/uploads/${first.fileId}/content?token=no`, pdf)).status, 401);
  });
});
