import type { PoolClient } from 'pg';
import { pool } from '../../db.js';
import { config } from '../../config.js';
import { hashPin as hashPassword, verifyPin as verifyPassword } from '../identity/pin.js';
import { hashRefreshToken as hashToken, newRefreshToken as newToken } from '../identity/tokens.js';
import { signStaffToken } from './access.js';

const decoy = hashPassword('no-such-account');

async function startSession(db: PoolClient, staffId: string) {
  const refreshToken = newToken();
  const { rows } = await db.query<{ id: string }>(
    `insert into hospital_sessions (staff_id, refresh_token_hash, expires_at)
     values ($1, $2, now() + make_interval(days => $3)) returning id`,
    [staffId, hashToken(refreshToken), config.hospitalSessionDays],
  );
  return {
    accessToken: await signStaffToken(staffId, rows[0]!.id),
    refreshToken,
    expiresIn: config.accessTokenTtlMinutes * 60,
  };
}

/** The signed-in person and their hospital, in the shape the portal expects. */
export async function profileOf(staffId: string, db: PoolClient | typeof pool = pool) {
  const { rows } = await db.query(
    `select json_build_object(
              'id', st.id, 'name', st.name, 'email', st.email, 'role', st.role,
              'branchId', st.branch_id, 'status', st.status) as staff,
            json_build_object(
              'id', h.id, 'name', h.name,
              'branches', coalesce(
                (select json_agg(json_build_object('id', b.id, 'name', b.name, 'address', b.address)
                                 order by b.name)
                 from hospital_branches b where b.hospital_id = h.id),
                '[]'::json)) as hospital
     from hospital_staff st join hospitals h on h.id = st.hospital_id
     where st.id = $1`,
    [staffId],
  );
  return rows[0];
}

export async function transaction<T>(work: (db: PoolClient) => Promise<T>): Promise<T> {
  const db = await pool.connect();
  try {
    await db.query('begin');
    const result = await work(db);
    await db.query('commit');
    return result;
  } catch (err) {
    await db.query('rollback').catch(() => undefined);
    throw err;
  } finally {
    db.release();
  }
}

export const login = (email: string, password: string) =>
  transaction(async (db) => {
    const { rows } = await db.query<{
      id: string;
      password_hash: string | null;
      status: string;
      failed_attempts: number;
      lock_seconds: number | null;
    }>(
      `select id, password_hash, status, failed_attempts,
              ceil(extract(epoch from (locked_until - now())))::int as lock_seconds
       from hospital_staff where email = $1 for update`,
      [email],
    );
    const row = rows[0];
    if (!row?.password_hash) {
      await verifyPassword(password, await decoy);
      return { ok: false as const, reason: 'invalid' as const };
    }
    if ((row.lock_seconds ?? 0) > 0) {
      return { ok: false as const, reason: 'locked' as const, seconds: row.lock_seconds! };
    }
    if (!(await verifyPassword(password, row.password_hash))) {
      const attempts = row.failed_attempts + 1;
      const lock = attempts >= config.pinMaxAttempts;
      await db.query(
        `update hospital_staff set failed_attempts = $2,
                locked_until = case when $3 then now() + make_interval(mins => $4) end
         where id = $1`,
        [row.id, lock ? 0 : attempts, lock, config.pinLockMinutes],
      );
      return lock
        ? { ok: false as const, reason: 'locked' as const, seconds: config.pinLockMinutes * 60 }
        : { ok: false as const, reason: 'invalid' as const };
    }
    // Said only after the right password, so it does not reveal who has an account.
    if (row.status !== 'active') return { ok: false as const, reason: 'inactive' as const };
    await db.query(
      'update hospital_staff set failed_attempts = 0, locked_until = null where id = $1',
      [row.id],
    );
    const tokens = await startSession(db, row.id);
    return { ok: true as const, body: { ...tokens, ...(await profileOf(row.id, db)) } };
  });

export const refresh = (refreshToken: string) =>
  transaction(async (db) => {
    const { rows } = await db.query<{ id: string; staff_id: string; revoked: boolean }>(
      `select s.id, s.staff_id, s.revoked_at is not null as revoked
       from hospital_sessions s join hospital_staff st on st.id = s.staff_id
       where s.refresh_token_hash = $1 and s.expires_at > now() and st.status = 'active'
       for update of s`,
      [hashToken(refreshToken)],
    );
    const row = rows[0];
    if (!row) return null;
    // A used token coming back suggests theft: sign this person out everywhere.
    if (row.revoked) {
      await db.query(
        'update hospital_sessions set revoked_at = now() where staff_id = $1 and revoked_at is null',
        [row.staff_id],
      );
      return null;
    }
    await db.query('update hospital_sessions set revoked_at = now() where id = $1', [row.id]);
    return startSession(db, row.staff_id);
  });

export async function acceptInvite(token: string, name: string, password: string) {
  const passwordHash = await hashPassword(password);
  const accepted = await pool.query<{ hospital_id: string }>(
    `update hospital_staff
     set name = $2, password_hash = $3, status = 'active',
         invite_hash = null, invite_expires_at = null
     where invite_hash = $1 and invite_expires_at > now() and status = 'invited'
     returning hospital_id`,
    [hashToken(token), name, passwordHash],
  );
  if (!accepted.rows[0]) return false;
  await pool.query(
    "insert into hospital_activity (hospital_id, who, what) values ($1, $2, 'Accepted an invite')",
    [accepted.rows[0].hospital_id, name],
  );
  return true;
}
