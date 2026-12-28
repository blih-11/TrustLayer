import { pool } from '../../db.js';
import { config } from '../../config.js';
import { hashPin as hashSecret, verifyPin as verifySecret } from './pin.js';
import { consumeSetupToken } from './setup-token.store.js';
import { hashRefreshToken, newRefreshToken, signAccessToken } from './tokens.js';

type Channel = 'phone' | 'email';

export type PasswordLogin =
  | { ok: true; userId: string; hasPin: boolean }
  | { ok: false; reason: 'invalid' }
  | { ok: false; reason: 'locked'; retryAfterSeconds: number };

// Verified against when there is no account, so both cases take about as long.
const decoy = hashSecret('no-such-account');

export async function loginWithPassword(
  channel: Channel,
  destination: string,
  password: string,
): Promise<PasswordLogin> {
  const db = await pool.connect();
  try {
    await db.query('begin');
    const { rows } = await db.query<{
      user_id: string;
      password_hash: string;
      failed_attempts: number;
      lock_seconds: number | null;
      has_pin: boolean;
    }>(
      `select p.user_id, p.password_hash, p.failed_attempts,
              ceil(extract(epoch from (p.locked_until - now())))::int as lock_seconds,
              exists (select 1 from pins where pins.user_id = u.id) as has_pin
       from users u join passwords p on p.user_id = u.id
       where u.status in ('pending', 'active')
         and (($2 = 'phone' and u.phone = $1 and u.phone_verified_at is not null)
           or ($2 = 'email' and u.email = $1 and u.email_verified_at is not null))
       for update of p`,
      [destination, channel],
    );
    const row = rows[0];
    let result: PasswordLogin = { ok: false, reason: 'invalid' };

    if (!row) {
      await verifySecret(password, await decoy);
    } else if ((row.lock_seconds ?? 0) > 0) {
      result = { ok: false, reason: 'locked', retryAfterSeconds: row.lock_seconds! };
    } else if (await verifySecret(password, row.password_hash)) {
      await db.query(
        'update passwords set failed_attempts = 0, locked_until = null where user_id = $1',
        [row.user_id],
      );
      result = { ok: true, userId: row.user_id, hasPin: row.has_pin };
    } else {
      const attempts = row.failed_attempts + 1;
      const lock = attempts >= config.pinMaxAttempts;
      await db.query(
        `update passwords set failed_attempts = $2,
                locked_until = case when $3 then now() + make_interval(mins => $4) end
         where user_id = $1`,
        [row.user_id, lock ? 0 : attempts, lock, config.pinLockMinutes],
      );
      if (lock) {
        const retryAfterSeconds = config.pinLockMinutes * 60;
        result = { ok: false, reason: 'locked', retryAfterSeconds };
      }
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

/** Sets a new password and signs out everywhere. False if the token or account cannot be used. */
export async function resetPassword(userId: string, jti: string, password: string) {
  const passwordHash = await hashSecret(password);
  const db = await pool.connect();
  try {
    await db.query('begin');
    const user = await db.query(
      `select 1 from users where id = $1 and status in ('pending', 'active') for update`,
      [userId],
    );
    if (user.rowCount === 0 || !(await consumeSetupToken(db, jti, userId))) {
      await db.query('rollback');
      return false;
    }
    await db.query(
      `insert into passwords (user_id, password_hash) values ($1, $2)
       on conflict (user_id) do update
         set password_hash = excluded.password_hash, failed_attempts = 0,
             locked_until = null, updated_at = now()`,
      [userId, passwordHash],
    );
    await db.query(
      'update sessions set revoked_at = now() where user_id = $1 and revoked_at is null',
      [userId],
    );
    await db.query('commit');
    return true;
  } catch (err) {
    await db.query('rollback').catch(() => undefined);
    throw err;
  } finally {
    db.release();
  }
}

/** A browser session from a setup token: no PIN or phone involved. */
export async function createWebSession(userId: string, jti: string) {
  const refreshToken = newRefreshToken();
  const db = await pool.connect();
  try {
    await db.query('begin');
    const user = await db.query(
      `update users set status = 'active', updated_at = now()
       where id = $1 and status in ('pending', 'active')
         and (phone_verified_at is not null or email_verified_at is not null)`,
      [userId],
    );
    if (user.rowCount === 0 || !(await consumeSetupToken(db, jti, userId))) {
      await db.query('rollback');
      return null;
    }
    const device = await db.query<{ id: string }>(
      `insert into devices (user_id, platform, label, trusted_at, last_seen_at)
       values ($1, 'web', 'Web browser', now(), now()) returning id`,
      [userId],
    );
    // Signing in just now counts as confirming, for the step-up window.
    const session = await db.query<{ id: string }>(
      `insert into sessions
         (user_id, device_id, refresh_token_hash, expires_at, last_used_at, stepped_up_at)
       values ($1, $2, $3, now() + make_interval(days => $4), now(), now()) returning id`,
      [userId, device.rows[0]!.id, hashRefreshToken(refreshToken), config.refreshTokenTtlDays],
    );
    await db.query('commit');
    return {
      accessToken: await signAccessToken(userId, session.rows[0]!.id),
      refreshToken,
      expiresIn: config.accessTokenTtlMinutes * 60,
    };
  } catch (err) {
    await db.query('rollback').catch(() => undefined);
    throw err;
  } finally {
    db.release();
  }
}
