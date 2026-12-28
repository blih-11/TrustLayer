import './setup.js';
import { spawnSync } from 'node:child_process';
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { closeDb, get, post, relaxedLimits, startTestServer, stopTestServer } from './helpers.js';

let server: Server;
let base = '';

before(async () => {
  ({ server, base } = await startTestServer());
});
after(async () => {
  await stopTestServer(server);
  await closeDb();
});

async function preflight(origin: string) {
  return fetch(`${base}/auth/login`, {
    method: 'OPTIONS',
    headers: { Origin: origin, 'Access-Control-Request-Method': 'POST' },
  });
}

describe('CORS', () => {
  it('allows listed web origins', async () => {
    const res = await preflight('http://localhost:3001');
    assert.equal(res.status, 204);
    assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:3001');
    assert.equal(res.headers.get('access-control-allow-credentials'), null);
  });

  it('gives unknown origins no permission headers', async () => {
    const res = await preflight('http://evil.example');
    assert.equal(res.headers.get('access-control-allow-origin'), null);
  });

  it('does not block requests that have no origin (mobile app, server to server)', async () => {
    assert.equal((await get(base, '/health')).status, 200);
  });
});

describe('error handling', () => {
  it('answers broken JSON with a short JSON error and no internals', async () => {
    const res = await post(base, '/auth/register', '{bad');
    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: 'Invalid request' });
  });

  it('rejects oversized bodies', async () => {
    const res = await post(base, '/auth/register', {
      email: 'a@example.com',
      pad: 'x'.repeat(200_000),
    });
    assert.equal(res.status, 413);
    assert.deepEqual(res.body, { error: 'Request too large' });
  });

  it('answers unknown routes with JSON', async () => {
    const res = await get(base, '/nope');
    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: 'Not found' });
  });
});

describe('security headers', () => {
  it('hides the framework and sets standard protections', async () => {
    const res = await get(base, '/health');
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(res.headers.get('strict-transport-security'));
  });
});

describe('rate limiting', () => {
  it('returns 429 with JSON once the limit is passed, and only on the limited route', async () => {
    const limited = await startTestServer({
      rateLimits: { ...relaxedLimits, register: { windowMs: 60_000, limit: 3 } },
    });
    try {
      const statuses: number[] = [];
      for (let i = 0; i < 5; i++) {
        statuses.push(
          (await post(limited.base, '/auth/register', { email: `r${i}@example.com` })).status,
        );
      }
      assert.deepEqual(statuses, [202, 202, 202, 429, 429]);
      const blocked = await post(limited.base, '/auth/register', { email: 'x@example.com' });
      assert.deepEqual(blocked.body, { error: 'Too many requests. Please try again later.' });
      assert.equal((await get(limited.base, '/health')).status, 200);
    } finally {
      await stopTestServer(limited.server);
    }
  });
});

describe('startup safety checks', () => {
  function startConfig(extra: Record<string, string>) {
    const strong = 'a'.repeat(64);
    return spawnSync(
      process.execPath,
      ['--import', 'tsx', '--eval', "await import('./src/config.ts')"],
      {
        cwd: new URL('../..', import.meta.url),
        encoding: 'utf8',
        env: {
          PATH: process.env.PATH ?? '',
          DATABASE_URL: process.env.DATABASE_URL ?? '',
          OTP_SECRET: strong,
          JWT_SECRET: strong,
          IDENTITY_SECRET: strong,
          ...extra,
        },
      },
    );
  }

  it('refuses placeholder or short secrets in production', () => {
    const placeholder = startConfig({
      NODE_ENV: 'production',
      CORS_ORIGINS: 'https://a.example',
      JWT_SECRET: 'change-me',
    });
    assert.notEqual(placeholder.status, 0);
    assert.match(placeholder.stderr, /JWT_SECRET/);
    const short = startConfig({
      NODE_ENV: 'production',
      CORS_ORIGINS: 'https://a.example',
      OTP_SECRET: 'tooshort',
    });
    assert.notEqual(short.status, 0);
    assert.match(short.stderr, /OTP_SECRET/);
  });

  it('refuses a missing or wildcard CORS list in production', () => {
    assert.notEqual(startConfig({ NODE_ENV: 'production' }).status, 0);
    assert.notEqual(startConfig({ NODE_ENV: 'production', CORS_ORIGINS: '*' }).status, 0);
  });

  it('starts in production with strong secrets and an explicit CORS list', () => {
    const ok = startConfig({ NODE_ENV: 'production', CORS_ORIGINS: 'https://app.example.com' });
    assert.equal(ok.status, 0, ok.stderr);
  });

  it('rejects an invalid TRUST_PROXY value', () => {
    assert.notEqual(startConfig({ NODE_ENV: 'development', TRUST_PROXY: 'yes' }).status, 0);
  });
});
