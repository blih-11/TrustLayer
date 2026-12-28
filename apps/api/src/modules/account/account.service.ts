import { pool } from '../../db.js';
import { config } from '../../config.js';

export const SPACES = ['credit', 'health'] as const;
export type Space = (typeof SPACES)[number];

export const CONSENT_PURPOSES = [
  'identity',
  'bank_transactions',
  'mobile_money',
  'credit_bureau',
  'documents',
] as const;
export type ConsentPurpose = (typeof CONSENT_PURPOSES)[number];

// Identity details are needed to run the account at all, so they cannot be switched off.
const REQUIRED: ReadonlySet<ConsentPurpose> = new Set(['identity']);
const GRANTED_BY_DEFAULT: ReadonlySet<ConsentPurpose> = new Set(['identity']);

// ------------------------------------------------------------------ profile

export type Profile = {
  firstName: string;
  lastName: string;
  dateOfBirth?: string;
  email?: string;
};

export type ProfilePatch = Partial<Profile>;

type ProfileRow = {
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  email: string | null;
};

const toProfile = (r: ProfileRow): Profile => ({
  firstName: r.first_name,
  lastName: r.last_name,
  ...(r.date_of_birth ? { dateOfBirth: r.date_of_birth } : {}),
  ...(r.email ? { email: r.email } : {}),
});

const PROFILE_COLUMNS = `first_name, last_name, to_char(date_of_birth, 'YYYY-MM-DD') as date_of_birth, email`;

export async function getProfile(userId: string): Promise<Profile | null> {
  const row = (
    await pool.query<ProfileRow>(`select ${PROFILE_COLUMNS} from profiles where user_id = $1`, [
      userId,
    ])
  ).rows[0];
  return row ? toProfile(row) : null;
}

/** Creates or updates the profile. Returns null when the result would have no first or last name. */
export async function saveProfile(userId: string, patch: ProfilePatch): Promise<Profile | null> {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const existing = (
      await client.query<ProfileRow>(
        `select ${PROFILE_COLUMNS} from profiles where user_id = $1 for update`,
        [userId],
      )
    ).rows[0];
    const current = existing ? toProfile(existing) : null;

    const merged = { ...current, ...patch };
    if (!merged.firstName || !merged.lastName) {
      await client.query('rollback');
      return null;
    }

    const row = (
      await client.query<ProfileRow>(
        `insert into profiles (user_id, first_name, last_name, date_of_birth, email)
         values ($1, $2, $3, $4, $5)
         on conflict (user_id) do update
           set first_name = excluded.first_name, last_name = excluded.last_name,
               date_of_birth = excluded.date_of_birth, email = excluded.email, updated_at = now()
         returning ${PROFILE_COLUMNS}`,
        [
          userId,
          merged.firstName,
          merged.lastName,
          merged.dateOfBirth ?? null,
          merged.email ?? null,
        ],
      )
    ).rows[0];
    await client.query('commit');
    return row ? toProfile(row) : null;
  } catch (err) {
    await client.query('rollback').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

// -------------------------------------------------------------- enrollments

export type Enrollments = { credit: string | null; health: string | null };

export async function getEnrollments(userId: string): Promise<Enrollments> {
  const rows = (
    await pool.query<{ space: Space; enrolled_at: Date }>(
      'select space, enrolled_at from enrollments where user_id = $1',
      [userId],
    )
  ).rows;
  const result: Enrollments = { credit: null, health: null };
  for (const r of rows) result[r.space] = r.enrolled_at.toISOString();
  return result;
}

/** Marks onboarding finished for a space. The first time is kept if it is called again. */
export async function enroll(userId: string, space: Space): Promise<Enrollments> {
  await pool.query(
    'insert into enrollments (user_id, space) values ($1, $2) on conflict do nothing',
    [userId, space],
  );
  return getEnrollments(userId);
}

// ------------------------------------------------------------------ consent

export type Consent = {
  purpose: ConsentPurpose;
  granted: boolean;
  required: boolean;
  updatedAt: string | null;
  expiresAt: string | null;
};

type ConsentRow = {
  purpose: ConsentPurpose;
  granted: boolean;
  updated_at: Date;
  expires_at: Date | null;
};

function toConsent(
  purpose: ConsentPurpose,
  row: ConsentRow | undefined,
  accountCreatedAt: Date,
): Consent {
  if (row) {
    return {
      purpose,
      granted: row.granted,
      required: REQUIRED.has(purpose),
      updatedAt: row.updated_at.toISOString(),
      expiresAt: row.expires_at?.toISOString() ?? null,
    };
  }
  // Never changed: the defaults apply. Identity was agreed to when the account was created.
  const granted = GRANTED_BY_DEFAULT.has(purpose);
  return {
    purpose,
    granted,
    required: REQUIRED.has(purpose),
    updatedAt: granted ? accountCreatedAt.toISOString() : null,
    expiresAt: null,
  };
}

async function accountCreatedAt(userId: string): Promise<Date> {
  const row = (
    await pool.query<{ created_at: Date }>('select created_at from users where id = $1', [userId])
  ).rows[0];
  return row?.created_at ?? new Date();
}

export async function listConsents(userId: string): Promise<Consent[]> {
  const [rows, created] = await Promise.all([
    pool.query<ConsentRow>(
      'select purpose, granted, updated_at, expires_at from consents where user_id = $1',
      [userId],
    ),
    accountCreatedAt(userId),
  ]);
  const byPurpose = new Map(rows.rows.map((r) => [r.purpose, r]));
  return CONSENT_PURPOSES.map((p) => toConsent(p, byPurpose.get(p), created));
}

export type SetConsentResult =
  { ok: true; consent: Consent } | { ok: false; reason: 'required' | 'step_up' };

/** Turns a data source on or off. Every real change is recorded permanently. */
export async function setConsent(
  userId: string,
  purpose: ConsentPurpose,
  granted: boolean,
  sessionId?: string,
): Promise<SetConsentResult> {
  if (!granted && REQUIRED.has(purpose)) return { ok: false, reason: 'required' };

  const created = await accountCreatedAt(userId);
  const client = await pool.connect();
  try {
    await client.query('begin');
    const current = (
      await client.query<ConsentRow>(
        `select purpose, granted, updated_at, expires_at from consents
         where user_id = $1 and purpose = $2 for update`,
        [userId, purpose],
      )
    ).rows[0];
    const was = current ? current.granted : GRANTED_BY_DEFAULT.has(purpose);

    if (was === granted) {
      await client.query('commit');
      return { ok: true, consent: toConsent(purpose, current, created) };
    }

    // Turning a data source off needs a recent PIN confirmation on this session.
    if (!granted) {
      const confirmed = await client.query(
        `select 1 from sessions
         where id = $1 and stepped_up_at > now() - make_interval(mins => $2)`,
        [sessionId ?? null, config.stepUpTtlMinutes],
      );
      if (confirmed.rowCount === 0) {
        await client.query('rollback');
        return { ok: false, reason: 'step_up' };
      }
    }

    const saved = (
      await client.query<ConsentRow>(
        `insert into consents (user_id, purpose, granted) values ($1, $2, $3)
         on conflict (user_id, purpose) do update set granted = excluded.granted, updated_at = now()
         returning purpose, granted, updated_at, expires_at`,
        [userId, purpose, granted],
      )
    ).rows[0];
    await client.query(
      'insert into consent_events (user_id, purpose, granted, session_id) values ($1, $2, $3, $4)',
      [userId, purpose, granted, sessionId ?? null],
    );
    await client.query('commit');
    return { ok: true, consent: toConsent(purpose, saved, created) };
  } catch (err) {
    await client.query('rollback').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}
