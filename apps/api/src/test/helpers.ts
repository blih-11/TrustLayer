import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp, type AppOptions } from '../app.js';
import { pool } from '../db.js';
import { setNotifier } from '../modules/notifications/notifier.js';

export type SentCode = { channel: 'phone' | 'email'; destination: string; code: string };
export const sentCodes: SentCode[] = [];

setNotifier({
  async sendCode(channel, destination, code) {
    sentCodes.push({ channel, destination, code });
  },
});

// Generous limits so ordinary tests never trip them. The rate limit test uses its own.
const relaxed = { windowMs: 60_000, limit: 10_000 };
export const relaxedLimits: NonNullable<AppOptions['rateLimits']> = {
  auth: relaxed,
  register: relaxed,
  verify: relaxed,
  pin: relaxed,
  device: relaxed,
  login: relaxed,
  refresh: relaxed,
  identity: relaxed,
};

export async function startTestServer(options: AppOptions = { rateLimits: relaxedLimits }) {
  const app = createApp(options);
  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address() as AddressInfo;
  return { server, base: `http://127.0.0.1:${port}` };
}

export async function stopTestServer(server: Server) {
  await new Promise<void>((resolve) => server.close(() => resolve()));
}

export async function resetDb() {
  await pool.query('truncate users, code_sends cascade');
  sentCodes.length = 0;
}

export async function closeDb() {
  await pool.end();
}

export type ApiResult = { status: number; body: Record<string, unknown>; headers: Headers };

export async function call(
  base: string,
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<ApiResult> {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  });
  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    parsed = { raw: text };
  }
  return { status: res.status, body: parsed, headers: res.headers };
}

export const post = (
  base: string,
  path: string,
  body?: unknown,
  headers?: Record<string, string>,
) => call(base, 'POST', path, body, headers);
export const get = (base: string, path: string, headers?: Record<string, string>) =>
  call(base, 'GET', path, undefined, headers);

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export function lastCode(destination: string): string {
  const found = [...sentCodes].reverse().find((c) => c.destination === destination);
  if (!found) throw new Error(`No code was sent to ${destination}`);
  return found.code;
}

export type Account = {
  email: string;
  pin: string;
  deviceId: string;
  accessToken: string;
  refreshToken: string;
};

// Runs the whole sign-up: register, verify, create PIN.
export async function createAccount(
  base: string,
  email = `user${Math.random().toString(36).slice(2, 10)}@example.com`,
  pin = '739150',
): Promise<Account> {
  await post(base, '/auth/register', { email });
  const verified = await post(base, '/auth/verify', { email, code: lastCode(email) });
  const created = await post(base, '/auth/pin', {
    setupToken: verified.body.setupToken,
    pin,
    device: { platform: 'ios', label: 'Test phone' },
  });
  if (created.status !== 201) throw new Error(`PIN setup failed: ${created.status}`);
  return {
    email,
    pin,
    deviceId: created.body.deviceId as string,
    accessToken: created.body.accessToken as string,
    refreshToken: created.body.refreshToken as string,
  };
}

// Signs in again to an existing account by code. Returns the setup token and whether the
// account already has a PIN. (Backdates earlier codes so the 60 second resend limit is not hit.)
export async function verifyAgain(base: string, email: string) {
  await pool.query("update verification_codes set created_at = now() - interval '5 minutes'");
  await post(base, '/auth/register', { email });
  const res = await post(base, '/auth/verify', { email, code: lastCode(email) });
  return {
    status: res.status,
    setupToken: res.body.setupToken as string,
    hasPin: res.body.hasPin as boolean | undefined,
    body: res.body,
  };
}

export const phone2 = { platform: 'android' as const, label: 'Second phone' };
