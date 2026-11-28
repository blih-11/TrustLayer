import { pool } from '../../db.js';
import { config } from '../../config.js';
import { hashRefreshToken, newRefreshToken, signAccessToken } from './tokens.js';

export type RefreshResult =
  { ok: true; accessToken: string; refreshToken: string; expiresIn: number } | { ok: false };

export async function refreshSession(oldToken: string): Promise<RefreshResult> {
  const client = await pool.connect();
  try {
    await client.query('begin');

    const found = await client.query<{
      id: string;
      user_id: string;
      device_id: string;
      revoked: boolean;
      expired: boolean;
    }>(
      `select s.id, s.user_id, s.device_id,
              (s.revoked_at is not null) as revoked,
              (s.expires_at <= now()) as expired
       from sessions s
       join devices d on d.id = s.device_id
       join users u on u.id = s.user_id
       where s.refresh_token_hash = $1
         and d.revoked_at is null
         and d.trusted_at is not null
         and u.status = 'active'
       for update of s`,
      [hashRefreshToken(oldToken)],
    );

    const row = found.rows[0];
    if (!row) {
      await client.query('rollback');
      return { ok: false };
    }

    // An already-used token coming back suggests theft: end every session on this device.
    if (row.revoked) {
      await client.query(
        'update sessions set revoked_at = now() where device_id = $1 and revoked_at is null',
        [row.device_id],
      );
      await client.query('commit');
      return { ok: false };
    }

    if (row.expired) {
      await client.query('rollback');
      return { ok: false };
    }

    // Rotate: cancel the old session, start a new one.
    await client.query('update sessions set revoked_at = now() where id = $1', [row.id]);

    const refreshToken = newRefreshToken();
    const created = await client.query<{ id: string }>(
      `insert into sessions (user_id, device_id, refresh_token_hash, expires_at, last_used_at)
       values ($1, $2, $3, now() + make_interval(days => $4), now())
       returning id`,
      [row.user_id, row.device_id, hashRefreshToken(refreshToken), config.refreshTokenTtlDays],
    );
    const sessionId = created.rows[0]?.id;
    if (!sessionId) throw new Error('Could not create session');

    await client.query('update devices set last_seen_at = now() where id = $1', [row.device_id]);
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

export async function logoutSession(refreshToken: string): Promise<void> {
  await pool.query(
    'update sessions set revoked_at = now() where refresh_token_hash = $1 and revoked_at is null',
    [hashRefreshToken(refreshToken)],
  );
}

export async function logoutAllSessions(userId: string): Promise<void> {
  await pool.query(
    'update sessions set revoked_at = now() where user_id = $1 and revoked_at is null',
    [userId],
  );
}
