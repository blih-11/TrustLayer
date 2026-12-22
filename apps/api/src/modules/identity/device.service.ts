import type { PoolClient } from 'pg';
import { pool } from '../../db.js';
import { config } from '../../config.js';
import { hashPin, isWeakPin, verifyPin } from './pin.js';
import { consumeSetupToken, isSetupTokenUsed } from './setup-token.store.js';
import { hashRefreshToken, newRefreshToken, signAccessToken } from './tokens.js';
import type { DeviceInfo } from './pin.service.js';

export type SessionGrant = {
  accessToken: string;
  refreshToken: string;
  deviceId: string;
  expiresIn: number;
};

export type DeviceResult =
  | ({ ok: true } & SessionGrant)
  | { ok: false; reason: 'invalid_token' | 'weak_pin' | 'invalid' | 'unavailable' }
  | { ok: false; reason: 'locked'; retryAfterSeconds: number };

// Registers a trusted device and starts a session for it, inside the caller's transaction.
async function grantSession(
  client: PoolClient,
  userId: string,
  device: DeviceInfo,
): Promise<SessionGrant> {
  const deviceRow = await client.query<{ id: string }>(
    `insert into devices (user_id, platform, label, trusted_at, last_seen_at)
     values ($1, $2, $3, now(), now())
     returning id`,
    [userId, device.platform, device.label ?? null],
  );
  const deviceId = deviceRow.rows[0]?.id;
  if (!deviceId) throw new Error('Could not create device');

  const refreshToken = newRefreshToken();
  const sessionRow = await client.query<{ id: string }>(
    `insert into sessions (user_id, device_id, refresh_token_hash, expires_at, last_used_at)
     values ($1, $2, $3, now() + make_interval(days => $4), now())
     returning id`,
    [userId, deviceId, hashRefreshToken(refreshToken), config.refreshTokenTtlDays],
  );
  const sessionId = sessionRow.rows[0]?.id;
  if (!sessionId) throw new Error('Could not create session');

  return {
    accessToken: await signAccessToken(userId, sessionId),
    refreshToken,
    deviceId,
    expiresIn: config.accessTokenTtlMinutes * 60,
  };
}

// An existing account signs in on a new phone: a verified code (the setup token) plus the
// account's current PIN. Wrong PINs count towards the same lockout as /auth/login.
export async function trustNewDevice(
  userId: string,
  jti: string,
  pin: string,
  device: DeviceInfo,
): Promise<DeviceResult> {
  const client = await pool.connect();
  try {
    await client.query('begin');

    if (await isSetupTokenUsed(client, jti)) {
      await client.query('rollback');
      return { ok: false, reason: 'invalid_token' };
    }

    const found = await client.query<{
      pin_hash: string;
      failed_attempts: number;
      is_locked: boolean;
      lock_seconds: number | null;
    }>(
      `select p.pin_hash, p.failed_attempts,
              (p.locked_until is not null and p.locked_until > now()) as is_locked,
              ceil(extract(epoch from (p.locked_until - now())))::int as lock_seconds
       from users u
       join pins p on p.user_id = u.id
       where u.id = $1 and u.status = 'active'
       for update of p`,
      [userId],
    );
    const row = found.rows[0];
    if (!row) {
      await client.query('rollback');
      return { ok: false, reason: 'unavailable' };
    }

    if (row.is_locked) {
      await client.query('rollback');
      return { ok: false, reason: 'locked', retryAfterSeconds: Math.max(row.lock_seconds ?? 0, 1) };
    }

    if (!(await verifyPin(pin, row.pin_hash))) {
      const attempts = row.failed_attempts + 1;
      if (attempts >= config.pinMaxAttempts) {
        await client.query(
          `update pins set failed_attempts = 0,
                  locked_until = now() + make_interval(mins => $2), updated_at = now()
           where user_id = $1`,
          [userId, config.pinLockMinutes],
        );
        await client.query('commit');
        return { ok: false, reason: 'locked', retryAfterSeconds: config.pinLockMinutes * 60 };
      }
      await client.query(
        'update pins set failed_attempts = $2, updated_at = now() where user_id = $1',
        [userId, attempts],
      );
      await client.query('commit');
      return { ok: false, reason: 'invalid' };
    }

    if (!(await consumeSetupToken(client, jti, userId))) {
      await client.query('rollback');
      return { ok: false, reason: 'invalid_token' };
    }

    await client.query(
      'update pins set failed_attempts = 0, locked_until = null, updated_at = now() where user_id = $1',
      [userId],
    );
    const grant = await grantSession(client, userId, device);
    await client.query('commit');
    return { ok: true, ...grant };
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    client.release();
  }
}

// Forgot PIN: a verified code (the setup token) plus a new PIN. Proving control of the contact
// is what authorises it, so every other session is signed out and any lockout is cleared.
export async function resetPin(
  userId: string,
  jti: string,
  newPin: string,
  device: DeviceInfo,
): Promise<DeviceResult> {
  if (isWeakPin(newPin)) return { ok: false, reason: 'weak_pin' };
  const pinHash = await hashPin(newPin);

  const client = await pool.connect();
  try {
    await client.query('begin');

    const found = await client.query(
      `select p.user_id from users u
       join pins p on p.user_id = u.id
       where u.id = $1 and u.status = 'active'
       for update of p`,
      [userId],
    );
    if (found.rowCount === 0) {
      await client.query('rollback');
      return { ok: false, reason: 'unavailable' };
    }

    if (!(await consumeSetupToken(client, jti, userId))) {
      await client.query('rollback');
      return { ok: false, reason: 'invalid_token' };
    }

    await client.query(
      `update pins set pin_hash = $2, failed_attempts = 0, locked_until = null, updated_at = now()
       where user_id = $1`,
      [userId, pinHash],
    );
    await client.query(
      'update sessions set revoked_at = now() where user_id = $1 and revoked_at is null',
      [userId],
    );
    const grant = await grantSession(client, userId, device);
    await client.query('commit');
    return { ok: true, ...grant };
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    client.release();
  }
}

export async function userHasPin(userId: string): Promise<boolean> {
  const found = await pool.query('select 1 from pins where user_id = $1', [userId]);
  return (found.rowCount ?? 0) > 0;
}
