import { z } from 'zod';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/**
 * POST /uploads → 201. Then PUT the file's bytes to uploadUrl (a path on the API), with no other
 * wrapping. GET /uploads/:id/content downloads your own file, DELETE /uploads/:id removes it.
 */
export const uploadRequestSchema = z.object({
  name: z.string().trim().min(1).max(200),
  contentType: z.enum(['application/pdf', 'image/jpeg', 'image/png']),
  size: z.number().int().positive().max(MAX_UPLOAD_BYTES),
});
export type UploadRequest = z.infer<typeof uploadRequestSchema>;

export const uploadResponseSchema = z.object({ fileId: z.string().uuid(), uploadUrl: z.string() });
export type UploadResponse = z.infer<typeof uploadResponseSchema>;
