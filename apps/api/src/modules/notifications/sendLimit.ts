import { createHmac } from 'node:crypto';
import { pool } from '../../db.js';
import { config } from '../../config.js';

export class CodeLimitReached extends Error {
  override message = 'Too many codes requested. Try again tomorrow.';
  retryAfterSeconds = 86_400;
}

/** Takes one send from the destination's daily allowance. Call release() if sending fails. */
export async function reserveSend(destination: string): Promise<{ release(): Promise<void> }> {
  const hash = createHmac('sha256', config.otpSecret).update(`send:${destination}`).digest('hex');
  const db = await pool.connect();
  try {
    await db.query('begin');
    // Parallel requests for one destination wait here, so they cannot all slip under the cap.
    await db.query('select pg_advisory_xact_lock(hashtext($1))', [hash]);
    await db.query("delete from code_sends where created_at < now() - interval '1 day'");
    const used = await db.query<{ n: number }>(
      'select count(*)::int as n from code_sends where destination_hash = $1',
      [hash],
    );
    if (used.rows[0]!.n >= config.codesPerDestinationPerDay) throw new CodeLimitReached();
    const added = await db.query<{ id: string }>(
      'insert into code_sends (destination_hash) values ($1) returning id',
      [hash],
    );
    await db.query('commit');
    return {
      async release() {
        await pool.query('delete from code_sends where id = $1', [added.rows[0]!.id]);
      },
    };
  } catch (err) {
    await db.query('rollback').catch(() => undefined);
    throw err;
  } finally {
    db.release();
  }
}
