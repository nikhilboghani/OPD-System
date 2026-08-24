import { Router } from 'express';

import { isMongoConnected } from '@/config/database';
import { sendError, sendSuccess } from '@/shared/utils/api-response';

export const apiRouter = Router();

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
