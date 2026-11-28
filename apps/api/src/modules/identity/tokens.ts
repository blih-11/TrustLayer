import { SignJWT, jwtVerify } from 'jose';
import { config } from '../../config.js';

const key = new TextEncoder().encode(config.jwtSecret);

export async function signSetupToken(userId: string): Promise<string> {
  return new SignJWT({ purpose: 'pin_setup' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${config.setupTokenTtlMinutes}m`)
    .sign(key);
}

export async function verifySetupToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'] });
    if (payload.purpose !== 'pin_setup' || !payload.sub) return null;
    return payload.sub;
  } catch {
    return null;
  }
}
