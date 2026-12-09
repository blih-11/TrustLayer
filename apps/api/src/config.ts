function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Check your .env file.`);
  return value;
}

const isProduction = process.env.NODE_ENV === 'production';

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

export const config = {
  port: Number(process.env.PORT ?? 3000),
  otpSecret: required('OTP_SECRET'),
  otpTtlMinutes: 10,
  otpResendSeconds: 60,
  otpMaxAttempts: 5,
  jwtSecret: required('JWT_SECRET'),
  setupTokenTtlMinutes: 10,
  accessTokenTtlMinutes: 15,
  refreshTokenTtlDays: 30,
  pinMaxAttempts: 5,
  pinLockMinutes: 15,
  corsOrigins: parseOrigins(),
};
