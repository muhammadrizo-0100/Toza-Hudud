import rateLimit from 'express-rate-limit';
import type { RequestHandler } from 'express';

export type RateLimitRule = { path: string; windowMs: number; max: number };

/** Per client IP. Login is slowed against password guessing, the public form against spam. */
export const RATE_LIMIT_RULES: readonly RateLimitRule[] = [
  { path: '/api/auth/login', windowMs: 15 * 60 * 1000, max: 10 },
  { path: '/api/public/requests', windowMs: 10 * 60 * 1000, max: 10 },
  { path: '/api/public/track', windowMs: 60 * 1000, max: 30 }
];

export function buildRateLimiter(rule: Pick<RateLimitRule, 'windowMs' | 'max'>): RequestHandler {
  return rateLimit({
    windowMs: rule.windowMs,
    limit: rule.max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { statusCode: 429, message: 'Juda ko‘p urinish. Birozdan so‘ng qayta urinib ko‘ring.' }
  });
}
