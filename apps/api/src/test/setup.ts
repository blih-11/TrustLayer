// Import this FIRST in every test file. It points the app at the test database only,
// and refuses to run against anything that is not clearly a test database.
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const url = process.env.TEST_DATABASE_URL;
if (!url) {
  throw new Error(
    'TEST_DATABASE_URL is not set. Create a test database (pnpm db:test:create) and add it to .env.',
  );
}
const dbName = new URL(url).pathname.replace('/', '');
if (!dbName.includes('test')) {
  throw new Error(
    `Refusing to run tests: database "${dbName}" does not look like a test database.`,
  );
}

process.env.DATABASE_URL = url;
process.env.NODE_ENV = 'test';
process.env.OTP_SECRET = randomBytes(32).toString('hex');
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.IDENTITY_SECRET = randomBytes(32).toString('hex');
process.env.UPLOAD_DIR = join(tmpdir(), `trustlayer-uploads-${process.pid}`);
process.env.CORS_ORIGINS = 'http://localhost:3001,http://localhost:3002';
delete process.env.TRUST_PROXY;
