import type { NextFunction, Request, Response } from 'express';
import { pool } from '../../db.js';
import { verifyAccessToken } from './tokens.js';

export type AuthContext = { userId: string; sessionId: string };

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export async function authenticate(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  const claims = token ? await verifyAccessToken(token) : null;

  if (!claims) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  try {
    // The session must still be live, the device not revoked, and the account active.
    const active = await pool.query(
      `select 1
       from sessions s
       join devices d on d.id = s.device_id
       join users u on u.id = s.user_id
       where s.id = $1 and s.user_id = $2
         and s.revoked_at is null and s.expires_at > now()
         and d.revoked_at is null
         and u.status = 'active'`,
      [claims.sessionId, claims.userId],
    );

    if (active.rowCount === 0) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    req.auth = claims;
    next();
  } catch (err) {
    console.error('Authentication check failed:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
}
