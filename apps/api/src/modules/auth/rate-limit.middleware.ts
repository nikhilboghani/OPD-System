import type { RequestHandler } from 'express';

import { AppError } from '@/shared/errors/AppError';

export const authRateLimit = (maxAttempts = 10, windowMs = 60_000): RequestHandler => {
  const attempts = new Map<string, { count: number; resetAt: number }>();
  return (req, _res, next) => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    const bucket = attempts.get(key);

    if (!bucket || bucket.resetAt <= now) {
      attempts.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    bucket.count += 1;

    if (bucket.count > maxAttempts) {
      next(new AppError('Too many attempts. Please try again shortly.', 429, 'RATE_LIMITED'));
      return;
    }

    next();
  };
};
