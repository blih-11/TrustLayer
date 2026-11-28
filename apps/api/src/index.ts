import express from 'express';
import { pool } from './db.js';

const app = express();
const port = Number(process.env.PORT ?? 3000);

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

app.listen(port, () => {
  console.log(`API running on http://localhost:${port}`);
});
