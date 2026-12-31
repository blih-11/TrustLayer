import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { pool } from './db.js';
import { config } from './config.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { createRateLimiters, type RateLimitOverrides } from './middleware/rateLimits.js';
import { identityRouter } from './modules/identity/identity.routes.js';
import { meRouter } from './modules/identity/me.routes.js';
import {
  consentsRouter,
  enrollmentsRouter,
  profileRouter,
} from './modules/account/account.routes.js';
import { devicesRouter, securityRouter } from './modules/identity/security.routes.js';
import { passwordRouter } from './modules/identity/password.routes.js';
import { hospitalsRouter } from './modules/health/hospitals.routes.js';
import { uploadsRouter } from './modules/uploads/uploads.routes.js';
import { hospitalRouter } from './modules/hospital/hospital.routes.js';
import { hospitalRequestsRouter } from './modules/health/hospital-requests.routes.js';
import { patientRouter } from './modules/health/patient.routes.js';
import { lenderReviewRouter, staffReviewRouter } from './modules/health/review.routes.js';
import { paymentsRouter, webhookRouter } from './modules/payments/payments.routes.js';
import { bankWebhookRouter, walletRouter } from './modules/wallet/wallet.routes.js';
import { kycRouter } from './modules/kyc/kyc.routes.js';

export type AppOptions = { rateLimits?: RateLimitOverrides };

export function createApp(options: AppOptions = {}) {
  const app = express();
  const limits = createRateLimiters(options.rateLimits);

  if (config.trustProxy !== false) app.set('trust proxy', config.trustProxy);

  app.use(helmet()); // security headers, and removes X-Powered-By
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
  app.use('/webhooks', bankWebhookRouter);
  app.use('/webhooks', webhookRouter); // before express.json, to keep the raw bytes
  app.use(express.json({ limit: config.bodyLimit }));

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

  app.use('/auth', limits.auth);
  app.use('/auth/register', limits.register);
  app.use('/auth/verify', limits.verify);
  app.use('/auth/pin', limits.pin); // also covers /auth/pin/reset
  app.use('/auth/device', limits.device);
  app.use('/auth/password/forgot', limits.register);
  app.use('/auth/password/reset', limits.verify);
  app.use('/auth/step-up', limits.pin);
  app.use('/auth/login', limits.login);
  app.use('/auth/refresh', limits.refresh);
  app.use('/auth', identityRouter);
  app.use('/auth', securityRouter);
  app.use('/health', hospitalsRouter);
  app.use('/health', patientRouter);
  app.use('/health', walletRouter);
  app.use('/health', paymentsRouter);
  app.use('/hospital/auth', limits.login);
  app.use('/hospital/patients', limits.identity);
  app.use('/hospital', hospitalRequestsRouter);
  app.use('/hospital', hospitalRouter);
  app.use('/internal/review', limits.login, staffReviewRouter);
  app.use('/internal/lender', limits.login, lenderReviewRouter);
  app.use('/uploads', uploadsRouter);
  app.use('/auth', passwordRouter);
  app.use('/me/devices', devicesRouter);
  app.use('/me', meRouter);
  app.use('/me/profile', profileRouter);
  app.use('/me/enrollments', enrollmentsRouter);
  app.use('/consents', consentsRouter);
  app.use('/identity', limits.identity, kycRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
