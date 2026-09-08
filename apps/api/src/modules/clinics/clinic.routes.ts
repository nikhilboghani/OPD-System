import { Router } from 'express';

import { authenticate, requireRole } from '@/modules/auth/auth.middleware';
import {
  addBranch,
  createClinic,
  getClinic,
  listClinics,
  updateBranch,
  updateClinic,
} from '@/modules/clinics/clinic.controller';
import {
  branchIdParamsSchema,
  clinicIdParamsSchema,
  createBranchSchema,
  createClinicSchema,
  updateBranchSchema,
  updateClinicSchema,
} from '@/modules/clinics/clinic.validation';
import { idempotencyMiddleware } from '@/modules/sync/idempotency.middleware';
import { UserRole } from '@/modules/users/user-role';
import { validate } from '@/shared/middleware/validate.middleware';

export const clinicRouter = Router();

clinicRouter.use(authenticate);
clinicRouter.use(idempotencyMiddleware);
clinicRouter.use(requireRole(UserRole.SUPER_ADMIN));

clinicRouter.get('/', listClinics);
clinicRouter.post('/', validate(createClinicSchema), createClinic);
clinicRouter.get('/:clinicId', validate(clinicIdParamsSchema), getClinic);
clinicRouter.put('/:clinicId', validate(clinicIdParamsSchema.merge(updateClinicSchema)), updateClinic);
clinicRouter.post('/:clinicId/branches', validate(clinicIdParamsSchema.merge(createBranchSchema)), addBranch);
clinicRouter.put(
  '/:clinicId/branches/:branchId',
  validate(branchIdParamsSchema.merge(updateBranchSchema)),
  updateBranch,
);
