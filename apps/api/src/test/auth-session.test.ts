import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createApp } from '../app';
import { authRateLimit } from '@/modules/auth/rate-limit.middleware';
import { hashRefreshToken, refreshCookieName } from '@/modules/auth/token.service';
import { UserModel } from '@/modules/users/user.model';
import { AppError } from '@/shared/errors/AppError';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('authentication sessions', () => {
  it('checks the expiry on the matching refresh session', async () => {
    const findUser = vi.spyOn(UserModel, 'findOne').mockResolvedValue(null);
    const response = await request(createApp())
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookieName + '=test-session')
      .expect(401);

    expect(response.body.code).toBe('AUTHENTICATION_REQUIRED');
    expect(findUser).toHaveBeenCalledWith({
      isActive: true,
      refreshSessions: {
        $elemMatch: {
          tokenHash: hashRefreshToken('test-session'),
          expiresAt: { $gt: expect.any(Date) },
        },
      },
    });
  });

  it('keeps refresh and login limits independent and enforces both', async () => {
    const app = express();
    for (const path of ['/login', '/refresh']) {
      app.post(path, authRateLimit(1), (_req, res) => { res.sendStatus(204); });
    }
    app.use((error: AppError, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      void _next;
      res.sendStatus(error.statusCode);
    });
    await request(app).post('/refresh').expect(204);
    await request(app).post('/refresh').expect(429);
    await request(app).post('/login').expect(204);
    await request(app).post('/login').expect(429);
  });
});
