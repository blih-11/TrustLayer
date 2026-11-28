import { createHmac, randomInt } from 'node:crypto';
import { config } from '../../config.js';

export function generateCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

export function hashCode(userId: string, code: string): string {
  return createHmac('sha256', config.otpSecret).update(`${userId}:${code}`).digest('hex');
}
