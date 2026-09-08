import { Router } from 'express';

import { authenticate, requireRole } from '@/modules/auth/auth.middleware';
import {
  createAppointment,
  getAppointmentOptions,
  listAppointments,
  updateAppointment,
} from '@/modules/appointments/appointment.controller';
import {
  appointmentIdParamsSchema,
  appointmentSearchSchema,
  createAppointmentSchema,
  updateAppointmentSchema,
} from '@/modules/appointments/appointment.validation';
import { idempotencyMiddleware } from '@/modules/sync/idempotency.middleware';
import { UserRole } from '@/modules/users/user-role';
import { validate } from '@/shared/middleware/validate.middleware';

export const appointmentRouter = Router();

appointmentRouter.use(authenticate);
appointmentRouter.use(idempotencyMiddleware);
appointmentRouter.use(requireRole(UserRole.ADMIN, UserRole.DOCTOR, UserRole.RECEPTIONIST));

appointmentRouter.get('/options', getAppointmentOptions);
appointmentRouter.get('/', validate(appointmentSearchSchema), listAppointments);
appointmentRouter.post('/', validate(createAppointmentSchema), createAppointment);
appointmentRouter.put('/:appointmentId', validate(appointmentIdParamsSchema.merge(updateAppointmentSchema)), updateAppointment);
