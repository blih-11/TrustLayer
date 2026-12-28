import { pool } from '../../db.js';
import { config } from '../../config.js';
import { hashPin, isWeakPin } from './pin.js';
import { consumeSetupToken } from './setup-token.store.js';
import { hashRefreshToken, newRefreshToken, signAccessToken } from './tokens.js';

export type DeviceInfo = { platform: 'ios' | 'android'; label?: string | undefined };

export type PinSetupResult =
  | {
      ok: true;
      accessToken: string;
      refreshToken: string;
      deviceId: string;
      expiresIn: number;
    }
  | { ok: false; reason: 'weak_pin' | 'unavailable' };

export async function createPinAndSession(
  userId: string,
  jti: string,
  pin: string,
  device: DeviceInfo,
): Promise<PinSetupResult> {
  if (isWeakPin(pin)) return { ok: false, reason: 'weak_pin' };

  const pinHash = await hashPin(pin);
  const refreshToken = newRefreshToken();

  const client = await pool.connect();
  try {
    await client.query('begin');

    // A verified contact and no PIN yet (web-only accounts are already active).
    const user = await client.query(
      `select id from users
       where id = $1 and status in ('pending', 'active')
         and (phone_verified_at is not null or email_verified_at is not null)
       for update`,
      [userId],
    );
    if (user.rowCount === 0) {
      await client.query('rollback');
      return { ok: false, reason: 'unavailable' };
    }

    if (!(await consumeSetupToken(client, jti, userId))) {
      await client.query('rollback');
      return { ok: false, reason: 'unavailable' };
    }

    const pinRow = await client.query(
      `insert into pins (user_id, pin_hash) values ($1, $2)
       on conflict (user_id) do nothing
       returning user_id`,
      [userId, pinHash],
    );
    if (pinRow.rowCount === 0) {
      await client.query('rollback');
      return { ok: false, reason: 'unavailable' };
    }

    await client.query(`update users set status = 'active', updated_at = now() where id = $1`, [
      userId,
    ]);

    const deviceRow = await client.query<{ id: string }>(
      `insert into devices (user_id, platform, label, trusted_at, last_seen_at)
       values ($1, $2, $3, now(), now())
       returning id`,
      [userId, device.platform, device.label ?? null],
    );
    const deviceId = deviceRow.rows[0]?.id;
    if (!deviceId) throw new Error('Could not create device');

    const sessionRow = await client.query<{ id: string }>(
      `insert into sessions (user_id, device_id, refresh_token_hash, expires_at, last_used_at)
       values ($1, $2, $3, now() + make_interval(days => $4), now())
       returning id`,
      [userId, deviceId, hashRefreshToken(refreshToken), config.refreshTokenTtlDays],
    );
    const sessionId = sessionRow.rows[0]?.id;
    if (!sessionId) throw new Error('Could not create session');

    await client.query('commit');

    return {
      ok: true,
      accessToken: await signAccessToken(userId, sessionId),
      refreshToken,
      deviceId,
      expiresIn: config.accessTokenTtlMinutes * 60,
    };
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    client.release();
  }
}
