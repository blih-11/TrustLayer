import { timingSafeEqual } from 'node:crypto';
import { pool } from '../../db.js';
import { config } from '../../config.js';
import { reserveSend } from '../notifications/sendLimit.js';
import { notifier } from '../notifications/notifier.js';
import { generateCode, hashCode } from './otp.js';
import { hashPin, verifyPin } from './pin.js';

type Channel = 'phone' | 'email';

export async function startRegistration(
  channel: Channel,
  destination: string,
  password?: string,
): Promise<void> {
  // Find the user, or create a pending one. SQL text is fixed, never built from input.
  const userResult =
    channel === 'phone'
      ? await pool.query<{ id: string }>(
          `insert into users (phone) values ($1)
           on conflict (phone) do update set updated_at = now()
           returning id`,
          [destination],
        )
      : await pool.query<{ id: string }>(
          `insert into users (email) values ($1)
           on conflict (email) do update set updated_at = now()
           returning id`,
          [destination],
        );

  const userId = userResult.rows[0]?.id;
  if (!userId) throw new Error('Could not create or find user');

  await sendNewCode(userId, channel, destination, password);
}

/** Sends a code only to an existing, verified account. Never creates one. */
export async function startPasswordReset(channel: Channel, destination: string): Promise<void> {
  const found = await pool.query<{ id: string }>(
    `select id from users
     where status in ('pending', 'active')
       and (($2 = 'phone' and phone = $1 and phone_verified_at is not null)
         or ($2 = 'email' and email = $1 and email_verified_at is not null))`,
    [destination, channel],
  );
  if (found.rows[0]) await sendNewCode(found.rows[0].id, channel, destination);
}

async function sendNewCode(
  userId: string,
  channel: Channel,
  destination: string,
  password?: string,
): Promise<void> {
  // Do not send a new code if one was created very recently.
  const recent = await pool.query<{ id: string; password_hash: string | null }>(
    `select id, password_hash from verification_codes
     where user_id = $1 and purpose = 'register'
       and created_at > now() - make_interval(secs => $2)`,
    [userId, config.otpResendSeconds],
  );
  if (recent.rows[0]) {
    // A second request with a different password could be someone else: keep neither.
    const { id, password_hash } = recent.rows[0];
    if (password_hash && !(password && (await verifyPin(password, password_hash)))) {
      await pool.query('update verification_codes set password_hash = null where id = $1', [id]);
    }
    return;
  }

  const allowance = await reserveSend(destination);
  const code = generateCode();

  // Only one live code at a time.
  await pool.query(
    `delete from verification_codes
     where user_id = $1 and purpose = 'register' and consumed_at is null`,
    [userId],
  );
  await pool.query(
    `insert into verification_codes
       (user_id, channel, purpose, code_hash, expires_at, password_hash)
     values ($1, $2, 'register', $3, now() + make_interval(mins => $4), $5)`,
    [
      userId,
      channel,
      hashCode(userId, code),
      config.otpTtlMinutes,
      password ? await hashPin(password) : null,
    ],
  );

  try {
    await notifier.sendCode(channel, destination, code);
  } catch (err) {
    await allowance.release();
    // Remove the unsent code, so the person can try again without waiting.
    await pool.query(
      `delete from verification_codes
       where user_id = $1 and purpose = 'register' and consumed_at is null`,
      [userId],
    );
    throw err;
  }
}

export async function verifyRegistration(
  channel: Channel,
  destination: string,
  code: string,
): Promise<string | null> {
  const client = await pool.connect();
  try {
    await client.query('begin');

    const user = await client.query<{ id: string }>(
      `select id from users
       where ($2 = 'phone' and phone = $1) or ($2 = 'email' and email = $1)`,
      [destination, channel],
    );
    const userId = user.rows[0]?.id;
    if (!userId) {
      await client.query('rollback');
      return null;
    }

    // Lock the live code row so two guesses can't race each other.
    const live = await client.query<{ id: string; code_hash: string; attempts: number }>(
      `select id, code_hash, attempts from verification_codes
       where user_id = $1 and purpose = 'register'
         and consumed_at is null and expires_at > now()
       order by created_at desc limit 1
       for update`,
      [userId],
    );
    const row = live.rows[0];
    if (!row || row.attempts >= config.otpMaxAttempts) {
      await client.query('rollback');
      return null;
    }

    const expected = Buffer.from(hashCode(userId, code));
    const actual = Buffer.from(row.code_hash);
    const matches = expected.length === actual.length && timingSafeEqual(expected, actual);

    if (!matches) {
      await client.query('update verification_codes set attempts = attempts + 1 where id = $1', [
        row.id,
      ]);
      await client.query('commit');
      return null;
    }

    await client.query('update verification_codes set consumed_at = now() where id = $1', [row.id]);
    // The password chosen at sign-up, only for an account that has neither PIN nor password.
    await client.query(
      `insert into passwords (user_id, password_hash)
       select user_id, password_hash from verification_codes
       where id = $1 and password_hash is not null
         and not exists (select 1 from pins where pins.user_id = verification_codes.user_id)
       on conflict (user_id) do nothing`,
      [row.id],
    );
    await client.query(
      `update users set
         phone_verified_at = case when $2 = 'phone' then coalesce(phone_verified_at, now()) else phone_verified_at end,
         email_verified_at = case when $2 = 'email' then coalesce(email_verified_at, now()) else email_verified_at end,
         updated_at = now()
       where id = $1`,
      [userId, channel],
    );
    await client.query('commit');
    return userId;
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    client.release();
  }
}
