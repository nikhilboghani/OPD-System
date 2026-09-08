import type { RequestHandler } from 'express';

import { IdempotencyModel } from '@/modules/sync/idempotency.model';

const writeMethods = new Set(['POST', 'PUT', 'DELETE']);

const ownerKeyFor = (req: Parameters<RequestHandler>[0]) => {
  const user = req.authUser;

  if (!user) {
    return undefined;
  }

  return user.clinicId ? `clinic:${String(user.clinicId)}` : `user:${String(user._id)}`;
};

export const idempotencyMiddleware: RequestHandler = async (req, res, next) => {
  if (!writeMethods.has(req.method)) {
    next();
    return;
  }

  const key = req.header('Idempotency-Key')?.trim();
  const ownerKey = ownerKeyFor(req);

  if (!key || !ownerKey) {
    next();
    return;
  }

  const path = req.originalUrl;
  const existing = await IdempotencyModel.findOne({ ownerKey, key, method: req.method, path });

  if (existing) {
    res.status(existing.statusCode).json(existing.responseBody);
    return;
  }

  const originalJson = res.json.bind(res);

  res.json = ((body: unknown) => {
    if (res.statusCode < 400) {
      void IdempotencyModel.create({
        ownerKey,
        key,
        method: req.method,
        path,
        statusCode: res.statusCode,
        responseBody: body,
      })
        .catch((error: unknown) => {
          req.log.warn({ err: error, idempotencyKey: key }, 'unable to persist idempotency response');
        })
        .finally(() => {
          originalJson(body);
        });

      return res;
    }

    return originalJson(body);
  }) as typeof res.json;

  next();
};
