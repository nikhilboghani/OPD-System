import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

import { env } from '@/config/env';
import { logger } from '@/config/logger';
import { AppError } from '@/shared/errors/AppError';
import { sendError } from '@/shared/utils/api-response';

type BodyParserError = SyntaxError & {
  status?: number;
  body?: unknown;
};

const isMalformedJsonError = (error: unknown): error is BodyParserError =>
  error instanceof SyntaxError &&
  typeof error === 'object' &&
  error !== null &&
  'status' in error &&
  (error as BodyParserError).status === 400 &&
  'body' in error;

export const errorMiddleware: ErrorRequestHandler = (error, req, res, _next) => {
  void _next;

  if (error instanceof AppError) {
    logger.warn(
      { requestId: req.requestId, code: error.code, statusCode: error.statusCode },
      error.message,
    );
    sendError(res, error.statusCode, error.message, error.code, error.details);
    return;
  }

  if (error instanceof ZodError) {
    sendError(res, 400, 'Validation failed', 'VALIDATION_ERROR', error.flatten());
    return;
  }

  if (isMalformedJsonError(error)) {
    sendError(res, 400, 'Malformed JSON request body', 'MALFORMED_JSON');
    return;
  }

  logger.error({ err: error, requestId: req.requestId }, 'Unhandled application error');

  const details = env.isProduction
    ? undefined
    : {
        error: error instanceof Error ? error.message : 'Unknown error',
      };

  sendError(res, 500, 'Something went wrong', 'INTERNAL_SERVER_ERROR', details);
};
