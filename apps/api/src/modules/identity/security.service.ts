import type { PoolClient } from 'pg';
import { pool } from '../../db.js';
import { config } from '../../config.js';
import { hashPin, isWeakPin, verifyPin } from './pin.js';

export type PinCheck =
  | { ok: true }
  | { ok: false; reason: 'invalid' }
  | { ok: false; reason: 'locked'; retryAfterSeconds: number };

/**
 * Checks the signed-in person's PIN, sharing the lockout with sign-in. onSuccess runs in the same
 * transaction, while the PIN row is still locked.
 */
async function withPin(
  userId: string,
  pin: string,
  onSuccess: (db: PoolClient) => Promise<void>,
): Promise<PinCheck> {
  const db = await pool.connect();
  try {
    await db.query('begin');
    const { rows } = await db.query<{
      pin_hash: string;
      failed_attempts: number;
      lock_seconds: number | null;
    }>(
      `select pin_hash, failed_attempts,
              ceil(extract(epoch from (locked_until - now())))::int as lock_seconds
       from pins where user_id = $1 for update`,
      [userId],
    );
    const row = rows[0];
    let result: PinCheck = { ok: true };

    if (!row) {
      result = { ok: false, reason: 'invalid' };
    } else if ((row.lock_seconds ?? 0) > 0) {
      result = { ok: false, reason: 'locked', retryAfterSeconds: row.lock_seconds! };
    } else if (!(await verifyPin(pin, row.pin_hash))) {
      const attempts = row.failed_attempts + 1;
      const lock = attempts >= config.pinMaxAttempts;
      await db.query(
        `update pins set failed_attempts = $2,
                locked_until = case when $3 then now() + make_interval(mins => $4) end,
                updated_at = now()
         where user_id = $1`,
        [userId, lock ? 0 : attempts, lock, config.pinLockMinutes],
      );
      result = lock
        ? { ok: false, reason: 'locked', retryAfterSeconds: config.pinLockMinutes * 60 }
        : { ok: false, reason: 'invalid' };
    } else {
      await db.query(
        'update pins set failed_attempts = 0, locked_until = null, updated_at = now() where user_id = $1',
        [userId],
      );
      await onSuccess(db);
    }
    await db.query('commit');
    return result;
  } catch (err) {
    await db.query('rollback').catch(() => undefined);
    throw err;
  } finally {
    db.release();
  }
}

export const stepUp = (userId: string, sessionId: string, pin: string) =>
  withPin(userId, pin, async (db) => {
    await db.query('update sessions set stepped_up_at = now() where id = $1', [sessionId]);
  });

export async function changePin(
  userId: string,
  sessionId: string,
  currentPin: string,
  newPin: string,
): Promise<PinCheck | { ok: false; reason: 'weak_pin' }> {
  if (isWeakPin(newPin) || newPin === currentPin) return { ok: false, reason: 'weak_pin' };
  const newHash = await hashPin(newPin);
  return withPin(userId, currentPin, async (db) => {
    await db.query('update pins set pin_hash = $2 where user_id = $1', [userId, newHash]);
    // Everyone else is signed out. This session stays.
    await db.query(
      'update sessions set revoked_at = now() where user_id = $1 and id <> $2 and revoked_at is null',
      [userId, sessionId],
    );
  });
}

export async function listDevices(userId: string, sessionId: string) {
  const { rows } = await pool.query<{
    id: string;
    label: string | null;
    platform: string;
    last_seen: Date;
    current: boolean;
  }>(
    `select d.id, d.label, d.platform, coalesce(d.last_seen_at, d.created_at) as last_seen,
            exists (select 1 from sessions s where s.id = $2 and s.device_id = d.id) as current
     from devices d
     where d.user_id = $1 and d.revoked_at is null and d.trusted_at is not null
       -- A browser is listed only while it is still signed in.
       and (d.platform <> 'web' or exists (
         select 1 from sessions s
         where s.device_id = d.id and s.revoked_at is null and s.expires_at > now()))
     order by last_seen desc`,
    [userId, sessionId],
  );
  return rows.map((d) => ({
    id: d.id,
    label:
      d.label ??
      (d.platform === 'ios' ? 'iPhone' : d.platform === 'web' ? 'Web browser' : 'Android phone'),
    platform: d.platform,
    lastSeen: d.last_seen.toISOString(),
    current: d.current,
    location: '', // Not collected.
  }));
}

export async function removeDevice(userId: string, sessionId: string, deviceId: string) {
  const device = (await listDevices(userId, sessionId)).find((d) => d.id === deviceId);
  if (!device) return 'not_found' as const;
  if (device.current) return 'current' as const;
  await pool.query(
    `with gone as (
       update devices set revoked_at = now() where id = $1 and user_id = $2 returning id
     )
     update sessions set revoked_at = now()
     where device_id in (select id from gone) and revoked_at is null`,
    [deviceId, userId],
  );
  return 'removed' as const;
}
