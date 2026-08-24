import { randomUUID } from 'node:crypto';

import type { RequestHandler } from 'express';

const requestIdHeader = 'x-request-id';

const isValidRequestId = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= 128;

export const requestIdMiddleware: RequestHandler = (req, res, next) => {
  const incomingRequestId = req.header(requestIdHeader);
  const requestId = isValidRequestId(incomingRequestId) ? incomingRequestId : randomUUID();

  req.requestId = requestId;
  res.setHeader('X-Request-ID', requestId);

  next();
};
