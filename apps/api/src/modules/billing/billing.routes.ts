import { Router } from 'express';
import { authenticate, requireRole } from '@/modules/auth/auth.middleware';
import { idempotencyMiddleware } from '@/modules/sync/idempotency.middleware';
import { UserRole } from '@/modules/users/user-role';
import { validate } from '@/shared/middleware/validate.middleware';
import { addPayment, createBill, listPatientBills } from '@/modules/billing/billing.controller';
import { addPaymentSchema, billIdParamsSchema, createBillSchema, patientBillParamsSchema } from '@/modules/billing/billing.validation';

export const billingRouter = Router();
billingRouter.use(authenticate, idempotencyMiddleware, requireRole(UserRole.ADMIN, UserRole.DOCTOR, UserRole.RECEPTIONIST));
billingRouter.get('/patients/:patientId', validate(patientBillParamsSchema), listPatientBills);
billingRouter.post('/', validate(createBillSchema), createBill);
billingRouter.post('/:billId/payments', validate(billIdParamsSchema.merge(addPaymentSchema)), addPayment);
