import type { RequestHandler } from 'express';

import { ClinicModel } from '@/modules/clinics/clinic.model';
import { UserModel } from '@/modules/users/user.model';
import type { UserRole } from '@/modules/users/user-role';
import { UserRole as Role } from '@/modules/users/user-role';
import { AppError } from '@/shared/errors/AppError';

import { verifyAccessToken } from './token.service';

const getBearerToken = (authorization: string | undefined) => {
  if (!authorization?.startsWith('Bearer ')) {
    return undefined;
  }

  return authorization.slice('Bearer '.length);
};

export const authenticate: RequestHandler = async (req, _res, next) => {
  const token = getBearerToken(req.headers.authorization);

  if (!token) {
    next(new AppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED'));
    return;
  }

  const payload = verifyAccessToken(token);

  if (!payload) {
    next(new AppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED'));
    return;
  }

  const user = await UserModel.findById(payload.sub);

  if (!user || !user.isActive || user.sessionVersion !== payload.sessionVersion) {
    next(new AppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED'));
    return;
  }

  if (user.role !== Role.SUPER_ADMIN) {
    if (!user.clinicId) {
      next(new AppError('Clinic context is required', 403, 'CLINIC_CONTEXT_REQUIRED'));
      return;
    }

    const clinic = await ClinicModel.findById(user.clinicId);

    if (!clinic?.isActive) {
      next(new AppError('Clinic is inactive', 403, 'CLINIC_INACTIVE'));
      return;
    }
  }

  req.authUser = user;
  next();
};

export const requireRole =
  (...roles: UserRole[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.authUser) {
      next(new AppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED'));
      return;
    }

    if (!roles.includes(req.authUser.role as UserRole)) {
      next(new AppError('You do not have access to this resource', 403, 'FORBIDDEN'));
      return;
    }

    next();
  };
