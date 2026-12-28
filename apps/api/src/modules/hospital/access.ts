import type { NextFunction, Request, Response } from 'express';
import { SignJWT, jwtVerify } from 'jose';
import { pool } from '../../db.js';
import { config } from '../../config.js';

export type HospitalRole = 'administrator' | 'finance_officer' | 'front_desk' | 'medical_staff';

// Keep in step with hospitalAccess in packages/types/src/hospital.ts (a test compares them).
export const hospitalAccess = {
  dashboard: ['administrator', 'finance_officer', 'front_desk'],
  requests: ['administrator', 'finance_officer', 'front_desk', 'medical_staff'],
  createRequest: ['administrator', 'front_desk'],
  settlements: ['administrator', 'finance_officer'],
  reports: ['administrator', 'finance_officer'],
  staff: ['administrator'],
  profile: ['administrator'],
  agreement: ['administrator', 'finance_officer'],
} satisfies Record<string, HospitalRole[]>;

export type StaffContext = {
  staffId: string;
  sessionId: string;
  hospitalId: string;
  name: string;
  role: HospitalRole;
  branchId: string | null;
};

declare global {
  namespace Express {
    interface Request {
      staff?: StaffContext;
    }
  }
}

const key = new TextEncoder().encode(config.jwtSecret);

// A different purpose from patient tokens, so neither works in place of the other.
export function signStaffToken(staffId: string, sessionId: string): Promise<string> {
  return new SignJWT({ purpose: 'hospital_access', sid: sessionId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(staffId)
    .setExpirationTime(`${config.accessTokenTtlMinutes}m`)
    .sign(key);
}

export async function authenticateStaff(req: Request, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace(/^Bearer /, '') ?? '';
  let staffId = '';
  let sessionId = '';
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'] });
    if (payload.purpose === 'hospital_access') {
      staffId = payload.sub ?? '';
      sessionId = String(payload.sid ?? '');
    }
  } catch {
    // Refused below.
  }
  // Role, branch and status are read on every request, so changes apply at once.
  const found = staffId
    ? await pool.query<StaffContext>(
        `select st.id as "staffId", s.id as "sessionId", st.hospital_id as "hospitalId",
                st.name, st.role, st.branch_id as "branchId"
         from hospital_sessions s join hospital_staff st on st.id = s.staff_id
         where s.id = $1 and st.id = $2 and st.status = 'active'
           and s.revoked_at is null and s.expires_at > now()`,
        [sessionId, staffId],
      )
    : null;
  if (!found?.rows[0]) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  req.staff = found.rows[0];
  next();
}

export function allow(area: keyof typeof hospitalAccess) {
  return (req: Request, res: Response, next: NextFunction) => {
    if ((hospitalAccess[area] as HospitalRole[]).includes(req.staff!.role)) return next();
    res.status(403).json({ error: 'Your role does not have access to this.' });
  };
}
