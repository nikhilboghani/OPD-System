import { join } from 'node:path';

import compression from 'compression';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';

import { env } from '@/config/env';
import { logger } from '@/config/logger';
import { errorMiddleware } from '@/shared/middleware/error.middleware';
import { notFoundMiddleware } from '@/shared/middleware/not-found.middleware';
import { requestIdMiddleware } from '@/shared/middleware/request-id.middleware';

import { apiRouter } from './routes';

export const createApp = (webDist?: string) => {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigins,
      credentials: true,
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: '6mb' }));
  app.use(express.urlencoded({ extended: true, limit: '6mb' }));
  app.use(requestIdMiddleware);
  app.use(
    pinoHttp({
      logger,
      redact: {
        paths: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
        remove: true,
      },
      genReqId: (req) => req.requestId,
      customProps: (req) => ({
        requestId: req.requestId,
      }),
      customSuccessObject: (req, res, val) => ({
        ...val,
        requestId: req.requestId,
        method: req.method,
        path: req.originalUrl,
        statusCode: res.statusCode,
      }),
      customErrorObject: (req, res, error, val) => ({
        ...val,
        err: error,
        requestId: req.requestId,
        method: req.method,
        path: req.originalUrl,
        statusCode: res.statusCode,
      }),
    }),
  );

  app.use('/api/v1', apiRouter);
  app.use('/api/v1', notFoundMiddleware);

  if (webDist) {
    app.use(express.static(webDist));
    app.get(
      ['/', '/login', '/forgot-password', '/admin', '/admin/*', '/app', '/app/*'],
      (_req, res) => {
        res.sendFile(join(webDist, 'index.html'));
      },
    );
  }

  app.use(errorMiddleware);

  return app;
};
