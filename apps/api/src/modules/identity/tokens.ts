import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { config } from '../../config.js';

const key = new TextEncoder().encode(config.jwtSecret);

/** via: how the person proved who they are. */
export async function signSetupToken(userId: string, via: 'code' | 'password'): Promise<string> {
  return new SignJWT({ purpose: 'pin_setup', via })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setJti(randomUUID())
    .setIssuedAt()
    .setExpirationTime(`${config.setupTokenTtlMinutes}m`)
    .sign(key);
}

export type SetupClaims = { userId: string; jti: string; via: 'code' | 'password' };

export async function verifySetupToken(token: string): Promise<SetupClaims | null> {
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'] });
    if (payload.purpose !== 'pin_setup' || !payload.sub || !payload.jti) return null;
    const via = payload.via === 'password' ? 'password' : 'code';
    return { userId: payload.sub, jti: payload.jti, via };
  } catch {
    return null;
  }
}

export async function signAccessToken(userId: string, sessionId: string): Promise<string> {
  return new SignJWT({ purpose: 'access', sid: sessionId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${config.accessTokenTtlMinutes}m`)
    .sign(key);
}

// Refresh tokens are random strings. Only a hash of each one is stored in the database.
export function newRefreshToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function verifyAccessToken(
  token: string,
): Promise<{ userId: string; sessionId: string } | null> {
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'] });
    if (payload.purpose !== 'access' || !payload.sub || typeof payload.sid !== 'string') {
      return null;
    }
    return { userId: payload.sub, sessionId: payload.sid };
  } catch {
    return null;
  }
}
