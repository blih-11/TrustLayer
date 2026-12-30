const isProduction = process.env.NODE_ENV === 'production';

const PLACEHOLDERS = new Set(['change-me', 'changeme', 'secret', 'password']);

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Check your .env file.`);
  return value;
}

function secret(name: string): string {
  const value = required(name);
  const weak = PLACEHOLDERS.has(value.toLowerCase()) || value.length < 32;
  if (weak && isProduction) {
    throw new Error(`${name} is a placeholder or shorter than 32 characters. Set a strong secret.`);
  }
  if (weak) {
    console.warn(`[config] ${name} is weak. Fine for local development, never for production.`);
  }
  return value;
}

function parseOrigins(): string[] {
  const raw =
    process.env.CORS_ORIGINS ?? (isProduction ? '' : 'http://localhost:3001,http://localhost:3002');

  const origins = raw
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  if (isProduction && origins.length === 0) {
    throw new Error('CORS_ORIGINS must be set in production.');
  }
  if (origins.includes('*')) {
    throw new Error('CORS_ORIGINS must list exact origins, not "*".');
  }
  return origins;
}

// Number of proxies in front of the API (for example 1 behind Cloudflare only).
// Leave unset when the API is reached directly, so client IPs cannot be spoofed.
function parseTrustProxy(): number | false {
  const raw = process.env.TRUST_PROXY;
  if (!raw) return false;
  const hops = Number(raw);
  if (!Number.isInteger(hops) || hops < 0 || hops > 5) {
    throw new Error('TRUST_PROXY must be a whole number of proxies between 0 and 5.');
  }
  return hops;
}

export type RateLimitRule = { windowMs: number; limit: number };

const minutes = (n: number) => n * 60 * 1000;

export const config = {
  port: Number(process.env.PORT ?? 3000),
  otpSecret: secret('OTP_SECRET'),
  otpTtlMinutes: 10,
  otpResendSeconds: 60,
  otpMaxAttempts: 5,
  jwtSecret: secret('JWT_SECRET'),
  // Keys the hashes of NIN and BVN. Changing it breaks duplicate detection.
  identitySecret: secret('IDENTITY_SECRET'),
  identityLookupsPerHour: 5,
  setupTokenTtlMinutes: 10,
  accessTokenTtlMinutes: 15,
  // Hospital staff often share desks, so their sessions are much shorter than patients'.
  hospitalSessionDays: 1,
  inviteTtlHours: 72,
  // Healthcare financing terms.
  contributionPercent: 30,
  offerValidDays: 7,
  hospitalPortalUrl: (process.env.HOSPITAL_PORTAL_URL ?? 'http://localhost:3001').replace(
    /\/+$/,
    '',
  ),
  refreshTokenTtlDays: 30,
  pinMaxAttempts: 5,
  stepUpTtlMinutes: 5,
  // SMS and email cost money: this caps what one number or address can receive.
  codesPerDestinationPerDay: 8,
  pinLockMinutes: 15,
  corsOrigins: parseOrigins(),
  trustProxy: parseTrustProxy(),
  bodyLimit: '100kb',
  // Per-IP limits. Mobile carriers often share one IP between many users, so these are
  // deliberately generous. The per-account code and PIN lockouts are the real protection.
  rateLimits: {
    auth: { windowMs: minutes(15), limit: 200 },
    register: { windowMs: minutes(60), limit: 20 },
    verify: { windowMs: minutes(15), limit: 40 },
    pin: { windowMs: minutes(15), limit: 30 },
    device: { windowMs: minutes(15), limit: 30 },
    login: { windowMs: minutes(15), limit: 40 },
    refresh: { windowMs: minutes(15), limit: 120 },
    identity: { windowMs: minutes(15), limit: 60 },
  } satisfies Record<string, RateLimitRule>,
};

export type RateLimitName = keyof typeof config.rateLimits;
