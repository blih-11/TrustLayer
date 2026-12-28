import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../db.js';
import { authenticate } from '../identity/auth.middleware.js';

const SELECT = `
  select h.id, h.name, h.category, h.city, h.area, h.address, h.hours, h.services,
         null::float as "distanceKm",
         coalesce(
           (select json_agg(json_build_object('id', b.id, 'name', b.name, 'address', b.address)
                            order by b.name)
            from hospital_branches b where b.hospital_id = h.id),
           '[]'::json) as branches
  from hospitals h
  where h.participating`;

const text = z.string().trim().min(2).max(120);
const MAX_REQUESTS_PER_DAY = 5;

// Mounted under /health. GET /health and /health/db stay public, so auth is set per route.
export const hospitalsRouter = Router();

// near=1 is accepted but does not sort yet: hospital and patient locations are not collected.
hospitalsRouter.get('/hospitals', authenticate, async (req, res) => {
  const q = z.string().trim().max(100).catch('').parse(req.query.q);
  // % and _ are typed characters here, not wildcards.
  const term = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
  const { rows } = await pool.query(
    `${SELECT} and concat_ws(' ', h.name, h.city, h.area, array_to_string(h.services, ' '))
       ilike $1 order by h.name limit 100`,
    [term],
  );
  res.json(rows);
});

hospitalsRouter.get('/hospitals/:id', authenticate, async (req, res) => {
  const id = z.string().uuid().safeParse(req.params.id);
  const found = id.success ? await pool.query(`${SELECT} and h.id = $1`, [id.data]) : null;
  if (!found?.rows[0]) {
    res.status(404).json({ error: 'Not found' });
    return;
  }
  res.json(found.rows[0]);
});

hospitalsRouter.post('/hospital-requests', authenticate, async (req, res) => {
  const body = z.object({ name: text, city: text }).strict().safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: 'Invalid request' });
    return;
  }
  const added = await pool.query(
    `insert into hospital_requests (user_id, name, city)
     select $1, $2, $3
     where (select count(*) from hospital_requests
            where user_id = $1 and created_at > now() - interval '1 day') < $4`,
    [req.auth!.userId, body.data.name, body.data.city, MAX_REQUESTS_PER_DAY],
  );
  if (added.rowCount === 0) {
    res.status(429).json({ error: 'Too many requests. Try again tomorrow.' });
    return;
  }
  res.status(201).json({ message: 'Thanks. We will contact the hospital and let you know.' });
});
