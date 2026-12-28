import { createApp } from './app.js';
import { config } from './config.js';
import { pool } from './db.js';
import { createMailer, setMailer } from './modules/notifications/mailer.js';
import { setNotifier } from './modules/notifications/notifier.js';
import { createNotifier } from './modules/notifications/providers.js';

setNotifier(createNotifier(process.env));
setMailer(createMailer(process.env));

const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`API running on http://localhost:${config.port}`);
});

// Finish in-flight requests, then close the database pool, so deploys do not cut users off.
function shutdown(signal: string) {
  console.log(`${signal} received, shutting down.`);
  server.close(() => {
    pool
      .end()
      .catch((err) => console.error('Error closing the database pool:', err))
      .finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
