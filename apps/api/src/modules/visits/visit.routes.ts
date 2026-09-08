import { Router } from 'express';

import { authenticate, requireRole } from '@/modules/auth/auth.middleware';
import { idempotencyMiddleware } from '@/modules/sync/idempotency.middleware';
import { UserRole } from '@/modules/users/user-role';
import {
  completeVisit,
  createVisit,
  getVisit,
  listPatientVisits,
  updateVisit,
} from '@/modules/visits/visit.controller';
import {
  completeVisitSchema,
  createVisitSchema,
  patientVisitParamsSchema,
  updateVisitSchema,
  visitIdParamsSchema,
} from '@/modules/visits/visit.validation';
import { validate } from '@/shared/middleware/validate.middleware';

export const visitRouter = Router();

visitRouter.use(authenticate);
visitRouter.use(idempotencyMiddleware);
visitRouter.use(requireRole(UserRole.ADMIN, UserRole.DOCTOR));

visitRouter.get('/patients/:patientId', validate(patientVisitParamsSchema), listPatientVisits);
visitRouter.post('/', validate(createVisitSchema), createVisit);
visitRouter.get('/:visitId', validate(visitIdParamsSchema), getVisit);
visitRouter.put('/:visitId', validate(visitIdParamsSchema.merge(updateVisitSchema)), updateVisit);
visitRouter.post('/:visitId/complete', validate(visitIdParamsSchema.merge(completeVisitSchema)), completeVisit);
