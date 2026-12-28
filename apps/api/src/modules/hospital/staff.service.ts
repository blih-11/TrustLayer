import { pool } from '../../db.js';
import { config } from '../../config.js';
import { sendEmail } from '../notifications/mailer.js';
import { CodeLimitReached, reserveSend } from '../notifications/sendLimit.js';
import { hashRefreshToken as hashToken, newRefreshToken as newToken } from '../identity/tokens.js';
import type { HospitalRole, StaffContext } from './access.js';
import { transaction } from './auth.service.js';

export class StaffError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const COLUMNS = `id, name, email, role, branch_id as "branchId", status`;

// These roles only see their own branch, so they must have one.
const BRANCH_ROLES: HospitalRole[] = ['front_desk', 'medical_staff'];

const log = (by: StaffContext, what: string) =>
  pool.query('insert into hospital_activity (hospital_id, who, what) values ($1, $2, $3)', [
    by.hospitalId,
    by.name,
    what,
  ]);

async function checkBranch(hospitalId: string, role: HospitalRole, branchId: string | null) {
  if (!branchId) {
    if (BRANCH_ROLES.includes(role)) throw new StaffError(400, 'Choose a branch for this role.');
    return;
  }
  const found = await pool.query(
    'select 1 from hospital_branches where id = $1 and hospital_id = $2',
    [branchId, hospitalId],
  );
  if (found.rowCount === 0) throw new StaffError(400, 'Choose one of your branches.');
}

/** Sends a fresh invite link; any earlier one stops working. */
async function sendInvite(staffId: string, email: string) {
  const token = newToken();
  try {
    await reserveSend(email);
  } catch (err) {
    if (err instanceof CodeLimitReached) throw new StaffError(429, 'Too many invites today.');
    throw err;
  }
  await pool.query(
    `update hospital_staff set invite_hash = $2, invite_sent_at = now(),
            invite_expires_at = now() + make_interval(hours => $3)
     where id = $1`,
    [staffId, hashToken(token), config.inviteTtlHours],
  );
  // After # the token stays in the browser and out of web server logs.
  const link = `${config.hospitalPortalUrl}/hospital/accept-invite#token=${token}`;
  try {
    await sendEmail(
      email,
      'Your TrustLayer hospital portal invite',
      `You have been invited to the TrustLayer hospital portal.\n\n${link}\n\nThe link works once and expires in ${config.inviteTtlHours} hours.`,
    );
  } catch (err) {
    console.error('Invite email failed:', (err as Error).message);
    throw new StaffError(503, 'The invite could not be sent. Use resend to try again.');
  }
}

export async function listStaff(by: StaffContext) {
  const { rows } = await pool.query(
    `select ${COLUMNS} from hospital_staff where hospital_id = $1 order by created_at`,
    [by.hospitalId],
  );
  return rows;
}

export async function listActivity(by: StaffContext) {
  const { rows } = await pool.query(
    `select id::text, who, what, at from hospital_activity
     where hospital_id = $1 order by id desc limit 100`,
    [by.hospitalId],
  );
  return rows;
}

export async function invite(
  by: StaffContext,
  email: string,
  role: HospitalRole,
  branchId: string | null,
) {
  await checkBranch(by.hospitalId, role, branchId);
  const added = await pool.query(
    `insert into hospital_staff (hospital_id, name, email, role, branch_id)
     values ($1, 'Pending invite', $2, $3, $4)
     on conflict (email) do nothing returning ${COLUMNS}`,
    [by.hospitalId, email, role, branchId],
  );
  if (!added.rows[0]) throw new StaffError(409, 'This email is already in use.');
  await log(by, `Invited ${email}`);
  await sendInvite(added.rows[0].id, email);
  return added.rows[0];
}

export async function resend(by: StaffContext, id: string) {
  const { rows } = await pool.query<{ email: string; recent: boolean | null }>(
    `select email, invite_sent_at > now() - make_interval(secs => $3) as recent
     from hospital_staff where id = $1 and hospital_id = $2 and status = 'invited'`,
    [id, by.hospitalId, config.otpResendSeconds],
  );
  const person = rows[0];
  if (!person) throw new StaffError(409, 'Only pending invites can be resent.');
  if (person.recent) throw new StaffError(429, 'Please wait before sending another invite.');
  await sendInvite(id, person.email);
  await log(by, `Resent invite to ${person.email}`);
  return { message: `Invite resent to ${person.email}.` };
}

export type StaffPatch = {
  role?: HospitalRole | undefined;
  branchId?: string | null | undefined;
  status?: 'active' | 'disabled' | undefined;
};

export async function updateStaff(by: StaffContext, id: string, patch: StaffPatch) {
  const current = (
    await pool.query(`select ${COLUMNS} from hospital_staff where id = $1 and hospital_id = $2`, [
      id,
      by.hospitalId,
    ])
  ).rows[0];
  if (!current) throw new StaffError(404, 'Not found');

  const role = patch.role ?? (current.role as HospitalRole);
  const branchId = patch.branchId === undefined ? current.branchId : patch.branchId;
  if (id === by.staffId && (role !== current.role || patch.status === 'disabled')) {
    throw new StaffError(409, 'You cannot change your own role or access.');
  }
  await checkBranch(by.hospitalId, role, branchId);

  const saved = await transaction(async (db) => {
    // Switching someone on who never set a password puts them back to invited.
    const { rows } = await db.query(
      `update hospital_staff set role = $2, branch_id = $3,
              status = case
                when $4::text = 'disabled' then 'disabled'
                when $4::text = 'active' and password_hash is null then 'invited'
                when $4::text = 'active' then 'active'
                else status end,
              invite_hash = case when $4::text = 'disabled' then null else invite_hash end
       where id = $1 returning ${COLUMNS}`,
      [id, role, branchId, patch.status ?? null],
    );
    if (patch.status === 'disabled') {
      await db.query(
        'update hospital_sessions set revoked_at = now() where staff_id = $1 and revoked_at is null',
        [id],
      );
    }
    return rows[0];
  });
  await log(by, `Updated ${current.email}`);
  return saved;
}
