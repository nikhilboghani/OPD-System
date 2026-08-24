import type { RequestHandler } from 'express';

import { sendError } from '@/shared/utils/api-response';

export const notFoundMiddleware: RequestHandler = (_req, res) => {
  sendError(res, 404, 'Route not found', 'ROUTE_NOT_FOUND');
};
