import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { pool } from '../../db.js';
import { allow, authenticateStaff, type StaffContext } from '../hospital/access.js';
import { CANCELLABLE, find, hospitalView, move } from './applications.js';

const uuid = z.string().uuid();
const error = (res: Response, status: number, message: string) =>
  res.status(status).json({ error: message });

// Administrators and finance see the whole hospital; front desk and medical staff one branch.
const scope = (s: StaffContext): [string, unknown[]] =>
  s.role === 'front_desk' || s.role === 'medical_staff'
    ? ['a.hospital_id = $1 and a.branch_id = $2', [s.hospitalId, s.branchId]]
    : ['a.hospital_id = $1', [s.hospitalId]];

async function visible(req: Request) {
  const id = uuid.safeParse(req.params.id);
  if (!id.success) return undefined;
  const [filter, params] = scope(req.staff!);
  return (await find(`${filter} and a.id = $${params.length + 1}`, [...params, id.data]))[0];
}

/** 0803…, 234803… and +234803… are the same Nigerian number. */
const toE164 = (value: string) => {
  const digits = value.replace(/[^\d]/g, '');
  if (/^0\d{10}$/.test(digits)) return `+234${digits.slice(1)}`;
  return `+${digits}`;
};

async function patient(where: 'u.phone = $1' | 'u.id = $1', value: string) {
  const { rows } = await pool.query<{ id: string; phone: string; first: string; last: string }>(
    `select u.id, u.phone, coalesce(p.first_name, k.first_name) as first,
            coalesce(p.last_name, k.last_name) as last
     from users u
     left join profiles p on p.user_id = u.id
     left join identity_checks k on k.user_id = u.id
     where ${where} and u.status = 'active' and u.phone_verified_at is not null`,
    [value],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    // Just enough for the desk to confirm who is in front of them.
    label: row.first ? `${row.first} ${row.last?.[0] ?? ''}.` : 'Patient',
    maskedPhone: `phone ending ${row.phone.slice(-4)}`,
  };
}

const newRequest = z.object({
  patientId: uuid,
  treatmentCategory: z.string().trim().min(2).max(80),
  branchId: uuid,
  totalCost: z.number().int().min(1000).max(50_000_000),
  billReference: z.string().trim().max(60).optional(),
  note: z.string().trim().max(1000).optional(),
});

// Mounted under /hospital, beside the staff routes.
export const hospitalRequestsRouter = Router();
const staff = [authenticateStaff];

hospitalRequestsRouter.get(
  '/patients/lookup',
  ...staff,
  allow('createRequest'),
  async (req, res) => {
    const q = z.string().max(30).catch('').parse(req.query.q);
    const found = await patient('u.phone = $1', toE164(q));
    res.json(
      found
        ? { found: true, patientId: found.id, label: found.label, maskedPhone: found.maskedPhone }
        : { found: false, patientId: null, label: null, maskedPhone: null },
    );
  },
);

hospitalRequestsRouter.get('/requests', ...staff, allow('requests'), async (req, res) => {
  res.json((await find(...scope(req.staff!))).map(hospitalView));
});

hospitalRequestsRouter.get('/requests/:id', ...staff, allow('requests'), async (req, res) => {
  const found = await visible(req);
  if (!found) return void error(res, 404, 'Request not found');
  res.json(hospitalView(found));
});

hospitalRequestsRouter.post('/requests', ...staff, allow('createRequest'), async (req, res) => {
  const body = newRequest.safeParse(req.body);
  if (!body.success) return void error(res, 400, 'Complete the treatment and billing details.');
  const by = req.staff!;
  const { patientId, branchId, totalCost, treatmentCategory, billReference, note } = body.data;

  const branch = await pool.query(
    'select 1 from hospital_branches where id = $1 and hospital_id = $2',
    [branchId, by.hospitalId],
  );
  if (!branch.rowCount || (by.role === 'front_desk' && branchId !== by.branchId)) {
    return void error(res, 400, 'Choose your branch.');
  }
  // Name and phone come from the account, never from the request.
  const who = await patient('u.id = $1', patientId);
  if (!who) return void error(res, 400, 'Find the patient first.');

  const added = await pool.query<{ id: string }>(
    `insert into health_applications
       (reference, user_id, hospital_id, branch_id, created_by, treatment_category, total_bill,
        bill_reference, hospital_note, patient_label, masked_phone)
     values ('HF-' || to_char(now(), 'YYYY') || '-' ||
               lpad(nextval('health_application_reference')::text, 4, '0'),
             $1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     returning id`,
    [
      who.id,
      by.hospitalId,
      branchId,
      by.staffId,
      treatmentCategory,
      totalCost,
      billReference || null,
      note || null,
      who.label,
      who.maskedPhone,
    ],
  );
  const [created] = await find('a.id = $1', [added.rows[0]!.id]);
  await pool.query('insert into hospital_activity (hospital_id, who, what) values ($1, $2, $3)', [
    by.hospitalId,
    by.name,
    `Created ${created!.reference}`,
  ]);
  res.status(201).json(hospitalView(created!));
});

hospitalRequestsRouter.post(
  '/requests/:id/cancel',
  ...staff,
  allow('createRequest'),
  async (req, res) => {
    const found = await visible(req);
    if (!found) return void error(res, 404, 'Request not found');
    const ok = await move(found.id, CANCELLABLE, {
      status: 'cancelled',
      review_stage: null,
      patient_note: 'Your hospital cancelled this request.',
    });
    if (!ok) return void error(res, 409, 'This request can no longer be cancelled.');
    res.json(hospitalView((await visible(req))!));
  },
);
