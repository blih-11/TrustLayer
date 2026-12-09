import express from 'express';
import cors from 'cors';
import { pool } from './db.js';
import { config } from './config.js';
import { identityRouter } from './modules/identity/identity.routes.js';
import { meRouter } from './modules/identity/me.routes.js';

const app = express();

app.use(
  cors({
    // Requests with no Origin header (the mobile app, curl, server to server) pass through.
    // Browsers must come from an origin on the allow list.
    origin: (origin, callback) => {
      callback(null, !origin || config.corsOrigins.includes(origin));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  }),
);

app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'trustlayer-api',
    time: new Date().toISOString(),
  });
});

app.get('/health/db', async (_req, res) => {
  try {
    const result = await pool.query('select now() as now');
    res.json({ status: 'ok', database: 'connected', time: result.rows[0]?.now });
  } catch (err) {
    console.error('Database health check failed:', err);
    res.status(503).json({ status: 'error', database: 'unreachable' });
  }
});

app.use('/auth', identityRouter);
app.use('/me', meRouter);

app.listen(config.port, () => {
  console.log(`API running on http://localhost:${config.port}`);
});
