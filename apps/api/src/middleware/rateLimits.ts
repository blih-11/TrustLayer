import { rateLimit } from 'express-rate-limit';
import { config, type RateLimitName, type RateLimitRule } from '../config.js';

export type RateLimitOverrides = Partial<Record<RateLimitName, Partial<RateLimitRule>>>;

export function createRateLimiters(overrides: RateLimitOverrides = {}) {
  const make = (name: RateLimitName) => {
    const rule = { ...config.rateLimits[name], ...overrides[name] };
    return rateLimit({
      windowMs: rule.windowMs,
      limit: rule.limit,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: 'Too many requests. Please try again later.' },
    });
  };

  return {
    auth: make('auth'),
    register: make('register'),
    verify: make('verify'),
    pin: make('pin'),
    device: make('device'),
    login: make('login'),
    refresh: make('refresh'),
    identity: make('identity'),
  };
}
