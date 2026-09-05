import { Router } from 'express';

import { appointmentRouter } from '@/modules/appointments/appointment.routes';
import { billingRouter } from '@/modules/billing/billing.routes';
import { isMongoConnected } from '@/config/database';
import { authRouter } from '@/modules/auth/auth.routes';
import { clinicRouter } from '@/modules/clinics/clinic.routes';
import { clinicalSettingRouter } from '@/modules/clinical-settings/clinical-setting.routes';
import { patientRouter } from '@/modules/patients/patient.routes';
import { userRouter } from '@/modules/users/user.routes';
import { visitRouter } from '@/modules/visits/visit.routes';
import { sendError, sendSuccess } from '@/shared/utils/api-response';

export const apiRouter = Router();

apiRouter.use('/auth', authRouter);
apiRouter.use('/appointments', appointmentRouter);
apiRouter.use('/billing', billingRouter);
apiRouter.use('/clinics', clinicRouter);
apiRouter.use('/clinical-settings', clinicalSettingRouter);
apiRouter.use('/patients', patientRouter);
apiRouter.use('/users', userRouter);
apiRouter.use('/visits', visitRouter);

apiRouter.get('/health', (_req, res) => {
  sendSuccess(res, 200, 'Service is healthy', { status: 'UP' });
});

apiRouter.get('/health/ready', (_req, res) => {
  if (!isMongoConnected()) {
    sendError(res, 503, 'Required dependency is unavailable', 'DATABASE_UNAVAILABLE');
    return;
  }

  sendSuccess(res, 200, 'Service is ready', {
    status: 'READY',
    dependencies: {
      mongodb: 'CONNECTED',
    },
  });
});
