import express, { Router, type NextFunction, type Request, type Response } from 'express';
import { SignJWT, jwtVerify } from 'jose';
import { z } from 'zod';
import { pool } from '../../db.js';
import { config } from '../../config.js';
import { authenticate } from '../identity/auth.middleware.js';
import { storage, StorageUnavailable } from './storage.js';

const key = new TextEncoder().encode(config.jwtSecret);
const MAX_PER_DAY = 50;
// Keep in step with uploadRequestSchema in packages/types/src/uploads.ts.
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const uploadRequestSchema = z.object({
  name: z.string().trim().min(1).max(200),
  contentType: z.enum(['application/pdf', 'image/jpeg', 'image/png']),
  size: z.number().int().positive().max(MAX_UPLOAD_BYTES),
});

// What each type's first bytes must be, so a renamed file is not accepted.
const SIGNATURES: Record<string, number[]> = {
  'application/pdf': [0x25, 0x50, 0x44, 0x46, 0x2d],
  'image/jpeg': [0xff, 0xd8, 0xff],
  'image/png': [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
};

const notFound = (res: Response) => res.status(404).json({ error: 'Not found' });
const uuid = z.string().uuid();

export const uploadsRouter = Router();

// Step 1: say what is coming, and get a short-lived address to send it to.
uploadsRouter.post('/', authenticate, async (req, res) => {
  const body = uploadRequestSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: 'Upload a PDF, JPG or PNG up to 5 MB.' });
    return;
  }
  const { name, contentType, size } = body.data;
  const added = await pool.query<{ id: string }>(
    `insert into uploads (user_id, name, content_type, size_bytes)
     select $1, $2, $3, $4
     where (select count(*) from uploads
            where user_id = $1 and created_at > now() - interval '1 day') < $5
     returning id`,
    [req.auth!.userId, name, contentType, size, MAX_PER_DAY],
  );
  const fileId = added.rows[0]?.id;
  if (!fileId) {
    res.status(429).json({ error: 'Too many uploads today. Try again tomorrow.' });
    return;
  }
  const token = await new SignJWT({ purpose: 'upload' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(fileId)
    .setExpirationTime('10m')
    .sign(key);
  res.status(201).json({ fileId, uploadUrl: `/uploads/${fileId}/content?token=${token}` });
});

async function checkToken(req: Request, res: Response, next: NextFunction) {
  try {
    const { payload } = await jwtVerify(String(req.query.token), key, { algorithms: ['HS256'] });
    if (payload.purpose === 'upload' && payload.sub === req.params.id) return next();
  } catch {
    // Falls through to the refusal.
  }
  res.status(401).json({ error: 'This upload link has expired.' });
}

// Step 2: the file itself. The token is checked before the body is read.
uploadsRouter.put(
  '/:id/content',
  checkToken,
  express.raw({ type: () => true, limit: MAX_UPLOAD_BYTES }),
  async (req, res) => {
    const db = await pool.connect();
    try {
      await db.query('begin');
      // Locked, so one link stores one file.
      const { rows } = await db.query<{ content_type: string; size_bytes: number }>(
        `select content_type, size_bytes from uploads
         where id = $1 and status = 'pending' for update`,
        [req.params.id],
      );
      const file = rows[0];
      const data: unknown = req.body;
      const signature = file ? SIGNATURES[file.content_type]! : [];
      if (
        !file ||
        !Buffer.isBuffer(data) ||
        data.length !== file.size_bytes ||
        !signature.every((byte, i) => data[i] === byte)
      ) {
        await db.query('rollback');
        res.status(400).json({ error: 'The file does not match what was announced.' });
        return;
      }
      await storage.put(String(req.params.id), data);
      await db.query("update uploads set status = 'stored' where id = $1", [req.params.id]);
      await db.query('commit');
      res.status(204).send();
    } catch (err) {
      await db.query('rollback').catch(() => undefined);
      if (!(err instanceof StorageUnavailable)) throw err;
      res.status(503).json({ error: 'File uploads are not available yet.' });
    } finally {
      db.release();
    }
  },
);

async function ownFile(req: Request) {
  const id = uuid.safeParse(req.params.id);
  if (!id.success) return undefined;
  const { rows } = await pool.query<{ id: string; name: string; content_type: string }>(
    `select id, name, content_type from uploads
     where id = $1 and user_id = $2 and status = 'stored'`,
    [id.data, req.auth!.userId],
  );
  return rows[0];
}

uploadsRouter.get('/:id/content', authenticate, async (req, res) => {
  const file = await ownFile(req);
  if (!file) return void notFound(res);
  const data = await storage.get(file.id);
  res.attachment(file.name).type(file.content_type).send(data);
});

uploadsRouter.delete('/:id', authenticate, async (req, res) => {
  const file = await ownFile(req);
  if (!file) return void notFound(res);
  await storage.remove(file.id);
  // The row stays, without its name, so that deleting does not reset the daily limit.
  await pool.query("update uploads set status = 'deleted', name = '' where id = $1", [file.id]);
  res.status(204).send();
});
