import { pool } from '../../db.js';
import { config } from '../../config.js';
import { notifier } from '../notifications/notifier.js';
import { generateCode, hashCode } from './otp.js';

type Channel = 'phone' | 'email';

export async function startRegistration(channel: Channel, destination: string): Promise<void> {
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

  // Do not send a new code if one was created very recently.
  const recent = await pool.query(
    `select 1 from verification_codes
     where user_id = $1 and purpose = 'register'
       and created_at > now() - make_interval(secs => $2)`,
    [userId, config.otpResendSeconds],
  );
  if (recent.rowCount && recent.rowCount > 0) return;

  const code = generateCode();

  // Only one live code at a time.
  await pool.query(
    `delete from verification_codes
     where user_id = $1 and purpose = 'register' and consumed_at is null`,
    [userId],
  );
  await pool.query(
    `insert into verification_codes (user_id, channel, purpose, code_hash, expires_at)
     values ($1, $2, 'register', $3, now() + make_interval(mins => $4))`,
    [userId, channel, hashCode(userId, code), config.otpTtlMinutes],
  );

  await notifier.sendCode(channel, destination, code);
}
