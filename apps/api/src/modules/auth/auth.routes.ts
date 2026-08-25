import { Router } from 'express';

import { authenticate } from '@/modules/auth/auth.middleware';
import { authRateLimit } from '@/modules/auth/rate-limit.middleware';
import { changePassword, login, logout, me, refresh } from '@/modules/auth/auth.controller';
import { changePasswordSchema, loginSchema } from '@/modules/users/user.validation';
import { validate } from '@/shared/middleware/validate.middleware';

export const authRouter = Router();

authRouter.post('/login', authRateLimit(), validate(loginSchema), login);
authRouter.post('/refresh', authRateLimit(), refresh);
authRouter.get('/me', authenticate, me);
authRouter.post('/logout', authenticate, logout);
authRouter.post('/change-password', authenticate, validate(changePasswordSchema), changePassword);
