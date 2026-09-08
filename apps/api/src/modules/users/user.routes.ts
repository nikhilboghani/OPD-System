import { Router } from 'express';

import { authenticate, requireRole } from '@/modules/auth/auth.middleware';
import {
  createUser,
  listSystemClinicUsers,
  listUsers,
  resetUserPassword,
  updateUser,
} from '@/modules/users/user.controller';
import { UserRole } from '@/modules/users/user-role';
import {
  clinicUserParamsSchema,
  createUserSchema,
  updateUserSchema,
  userIdParamsSchema,
} from '@/modules/users/user.validation';
import { idempotencyMiddleware } from '@/modules/sync/idempotency.middleware';
import { validate } from '@/shared/middleware/validate.middleware';

export const userRouter = Router();

userRouter.use(authenticate);
userRouter.use(idempotencyMiddleware);

userRouter.get('/clinic-users', requireRole(UserRole.SUPER_ADMIN), listSystemClinicUsers);
userRouter.get('/', requireRole(UserRole.ADMIN), listUsers);
userRouter.post('/', requireRole(UserRole.ADMIN), validate(createUserSchema), createUser);
userRouter.put(
  '/:userId',
  requireRole(UserRole.SUPER_ADMIN, UserRole.ADMIN),
  validate(userIdParamsSchema.merge(updateUserSchema)),
  updateUser,
);
userRouter.post(
  '/:userId/reset-password',
  requireRole(UserRole.SUPER_ADMIN, UserRole.ADMIN),
  validate(userIdParamsSchema),
  resetUserPassword,
);

userRouter.get('/clinics/:clinicId/users', requireRole(UserRole.SUPER_ADMIN), validate(clinicUserParamsSchema), listUsers);
userRouter.post('/clinics/:clinicId/users', requireRole(UserRole.SUPER_ADMIN), validate(clinicUserParamsSchema.merge(createUserSchema)), createUser);
