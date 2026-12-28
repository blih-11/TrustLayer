import { pool } from '../../db.js';
import { config } from '../../config.js';
import { verifyPin } from './pin.js';
import { hashRefreshToken, newRefreshToken, signAccessToken } from './tokens.js';

type Channel = 'phone' | 'email';

export type LoginResult =
  | { ok: true; accessToken: string; refreshToken: string; expiresIn: number }
  | { ok: false; reason: 'invalid' }
  | { ok: false; reason: 'locked'; retryAfterSeconds: number };

export async function loginWithPin(
  channel: Channel,
  destination: string,
  deviceId: string,
  pin: string,
): Promise<LoginResult> {
  const client = await pool.connect();
  try {
    await client.query('begin');

    // The device must belong to this user, be trusted and not be revoked.
    // The PIN row is locked so simultaneous guesses are handled one at a time.
    const found = await client.query<{
      user_id: string;
      pin_hash: string;
      failed_attempts: number;
      is_locked: boolean;
      lock_seconds: number | null;
    }>(
      `select u.id as user_id, p.pin_hash, p.failed_attempts,
              (p.locked_until is not null and p.locked_until > now()) as is_locked,
              ceil(extract(epoch from (p.locked_until - now())))::int as lock_seconds
       from users u
       join pins p on p.user_id = u.id
       join devices d on d.user_id = u.id
       where d.id = $1
         and d.trusted_at is not null
         and d.revoked_at is null
         and d.platform <> 'web'
         and u.status = 'active'
         and (($3 = 'phone' and u.phone = $2) or ($3 = 'email' and u.email = $2))
       for update of p`,
      [deviceId, destination, channel],
    );

    const row = found.rows[0];
    if (!row) {
      await client.query('rollback');
      return { ok: false, reason: 'invalid' };
    }

    if (row.is_locked) {
      await client.query('rollback');
      return { ok: false, reason: 'locked', retryAfterSeconds: Math.max(row.lock_seconds ?? 0, 1) };
    }

    const correct = await verifyPin(pin, row.pin_hash);

    if (!correct) {
      const attempts = row.failed_attempts + 1;
      if (attempts >= config.pinMaxAttempts) {
        await client.query(
          `update pins set failed_attempts = 0,
                  locked_until = now() + make_interval(mins => $2), updated_at = now()
           where user_id = $1`,
          [row.user_id, config.pinLockMinutes],
        );
        await client.query('commit');
        return { ok: false, reason: 'locked', retryAfterSeconds: config.pinLockMinutes * 60 };
      }
      await client.query(
        'update pins set failed_attempts = $2, updated_at = now() where user_id = $1',
        [row.user_id, attempts],
      );
      await client.query('commit');
      return { ok: false, reason: 'invalid' };
    }

    // Correct PIN: clear the counter, replace this device's old session, start a new one.
    await client.query(
      'update pins set failed_attempts = 0, locked_until = null, updated_at = now() where user_id = $1',
      [row.user_id],
    );
    await client.query(
      'update sessions set revoked_at = now() where device_id = $1 and revoked_at is null',
      [deviceId],
    );

    const refreshToken = newRefreshToken();
    const session = await client.query<{ id: string }>(
      `insert into sessions (user_id, device_id, refresh_token_hash, expires_at, last_used_at)
       values ($1, $2, $3, now() + make_interval(days => $4), now())
       returning id`,
      [row.user_id, deviceId, hashRefreshToken(refreshToken), config.refreshTokenTtlDays],
    );
    const sessionId = session.rows[0]?.id;
    if (!sessionId) throw new Error('Could not create session');

    await client.query('update devices set last_seen_at = now() where id = $1', [deviceId]);
    await client.query('commit');

    return {
      ok: true,
      accessToken: await signAccessToken(row.user_id, sessionId),
      refreshToken,
      expiresIn: config.accessTokenTtlMinutes * 60,
    };
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    client.release();
  }
}
