import type { ErrorRequestHandler, RequestHandler } from 'express';

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'Not found' });
};

// Always answer in JSON and never reveal stack traces, file paths or internal messages.
export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  const status = typeof err?.status === 'number' ? err.status : 500;

  if (status === 413) {
    res.status(413).json({ error: 'Request too large' });
    return;
  }
  if (status >= 400 && status < 500) {
    res.status(status).json({ error: 'Invalid request' });
    return;
  }

  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Something went wrong' });
};
