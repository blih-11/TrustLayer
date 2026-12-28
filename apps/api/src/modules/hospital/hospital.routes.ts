import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { pool } from '../../db.js';
import { allow, authenticateStaff } from './access.js';
import { acceptInvite, login, profileOf, refresh } from './auth.service.js';
import {
  invite,
  listActivity,
  listStaff,
  resend,
  StaffError,
  updateStaff,
} from './staff.service.js';

const email = z.string().trim().toLowerCase().email().max(254);
const role = z.enum(['administrator', 'finance_officer', 'front_desk', 'medical_staff']);
const password = z
  .string()
  .min(10)
  .max(128)
  .regex(/[A-Za-z]/)
  .regex(/\d/);

const invalid = (res: Response, error = 'Invalid request') => res.status(400).json({ error });

async function run(res: Response, status: number, work: () => Promise<unknown>) {
  try {
    res.status(status).json(await work());
  } catch (err) {
    if (!(err instanceof StaffError)) throw err;
    res.status(err.status).json({ error: err.message });
  }
}

export const hospitalRouter = Router();

hospitalRouter.post('/auth/login', async (req, res) => {
  const body = z.object({ email, password: z.string().min(1).max(128) }).safeParse(req.body);
  if (!body.success) return void invalid(res);
  const result = await login(body.data.email, body.data.password);
  if (result.ok) res.json(result.body);
  else if (result.reason === 'locked') {
    const error = 'Too many attempts. Try again later.';
    res.status(423).json({ error, retryAfterSeconds: result.seconds });
  } else if (result.reason === 'inactive') {
    res
      .status(403)
      .json({ error: 'Your access is not active. Contact your hospital administrator.' });
  } else res.status(401).json({ error: 'Email or password is incorrect.' });
});

hospitalRouter.post('/auth/refresh', async (req, res) => {
  const body = z.object({ refreshToken: z.string().min(20).max(200) }).safeParse(req.body);
  if (!body.success) return void invalid(res);
  const tokens = await refresh(body.data.refreshToken);
  if (tokens) res.json(tokens);
  else res.status(401).json({ error: 'Session expired. Please sign in again.' });
});

hospitalRouter.post('/auth/accept-invite', async (req, res) => {
  const body = z
    .object({
      token: z.string().min(20).max(200),
      name: z.string().trim().min(2).max(100),
      password,
    })
    .safeParse(req.body);
  if (!body.success) {
    return void invalid(res, 'Enter your name and a password of 10+ characters with a number.');
  }
  const { token, name } = body.data;
  if (await acceptInvite(token, name, body.data.password)) res.status(204).send();
  else res.status(401).json({ error: 'This invite has expired. Ask for a new one.' });
});

// Everything below needs a signed-in staff member.
hospitalRouter.use(authenticateStaff);

hospitalRouter.post('/auth/logout', async (req, res) => {
  await pool.query('update hospital_sessions set revoked_at = now() where id = $1', [
    req.staff!.sessionId,
  ]);
  res.status(204).send();
});

hospitalRouter.get('/me', async (req, res) => {
  res.json(await profileOf(req.staff!.staffId));
});

hospitalRouter.get('/staff', allow('staff'), async (req, res) => {
  res.json(await listStaff(req.staff!));
});

hospitalRouter.get('/activity', allow('staff'), async (req, res) => {
  res.json(await listActivity(req.staff!));
});

hospitalRouter.post('/staff', allow('staff'), async (req, res) => {
  const body = z
    .object({ email, role, branchId: z.string().uuid().nullable().default(null) })
    .strict()
    .safeParse(req.body);
  if (!body.success) return void invalid(res);
  const { data } = body;
  await run(res, 201, () => invite(req.staff!, data.email, data.role, data.branchId));
});

const staffId = (req: Request) => z.string().uuid().safeParse(req.params.id);

hospitalRouter.patch('/staff/:id', allow('staff'), async (req, res) => {
  const id = staffId(req);
  const body = z
    .object({
      role: role.optional(),
      branchId: z.string().uuid().nullable().optional(),
      status: z.enum(['active', 'disabled']).optional(),
    })
    .strict()
    .safeParse(req.body);
  if (!id.success || !body.success) return void invalid(res);
  await run(res, 200, () => updateStaff(req.staff!, id.data, body.data));
});

hospitalRouter.post('/staff/:id/resend', allow('staff'), async (req, res) => {
  const id = staffId(req);
  if (!id.success) return void invalid(res);
  await run(res, 200, () => resend(req.staff!, id.data));
});
