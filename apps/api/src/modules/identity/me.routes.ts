import { Router } from 'express';
import { pool } from '../../db.js';
import { authenticate } from './auth.middleware.js';

export const meRouter = Router();

meRouter.get('/', authenticate, async (req, res) => {
  const userId = req.auth?.userId;
  if (!userId) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  try {
    const result = await pool.query(
      `select id, email, phone, status,
              (email_verified_at is not null) as email_verified,
              (phone_verified_at is not null) as phone_verified,
              created_at
       from users where id = $1`,
      [userId],
    );
    const user = result.rows[0];
    if (!user) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    res.json(user);
  } catch (err) {
    console.error('Profile lookup failed:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});
