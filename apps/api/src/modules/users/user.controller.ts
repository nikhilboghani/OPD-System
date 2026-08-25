import type { RequestHandler } from 'express';

import { resetToDefaultPassword } from '@/modules/auth/auth.controller';
import { assertClinicUserAccess, createClinicUser } from '@/modules/users/user.service';
import { serializeUser } from '@/modules/users/user.serializer';
import { UserModel } from '@/modules/users/user.model';
import { UserRole } from '@/modules/users/user-role';
import { AppError } from '@/shared/errors/AppError';
import { sendSuccess } from '@/shared/utils/api-response';

export const listUsers: RequestHandler = async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const query: Record<string, unknown> = {};

    if (req.authUser!.role !== UserRole.SUPER_ADMIN) {
      query.clinicId = req.authUser!.clinicId;
    } else if (req.params.clinicId) {
      query.clinicId = req.params.clinicId;
    }

    if (search) {
      query.$or = [
        { firstName: new RegExp(search, 'i') },
        { lastName: new RegExp(search, 'i') },
        { username: new RegExp(search, 'i') },
      ];
    }

    const users = await UserModel.find(query).sort({ createdAt: -1 });
    sendSuccess(res, 200, 'Users loaded', { users: users.map(serializeUser) });
  } catch (error) {
    next(error);
  }
};

export const listSystemClinicUsers: RequestHandler = async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const query: Record<string, unknown> = { role: { $ne: UserRole.SUPER_ADMIN } };

    if (search) {
      query.$or = [
        { firstName: new RegExp(search, 'i') },
        { lastName: new RegExp(search, 'i') },
        { username: new RegExp(search, 'i') },
      ];
    }

    const users = await UserModel.find(query).sort({ createdAt: -1 });
    sendSuccess(res, 200, 'Clinic users loaded', { users: users.map(serializeUser) });
  } catch (error) {
    next(error);
  }
};

export const createUser: RequestHandler = async (req, res, next) => {
  try {
    const clinicId =
      req.authUser!.role === UserRole.SUPER_ADMIN ? req.params.clinicId : req.authUser!.clinicId?.toString();

    if (!clinicId) {
      throw new AppError('Clinic context is required', 400, 'CLINIC_CONTEXT_REQUIRED');
    }

    const { user, defaultPassword } = await createClinicUser({
      ...req.body,
      clinicId,
      createdBy: req.authUser!.id,
    });

    sendSuccess(res, 201, 'User created', {
      user: serializeUser(user),
      defaultPassword,
    });
  } catch (error) {
    next(error);
  }
};

export const updateUser: RequestHandler = async (req, res, next) => {
  try {
    const target = await UserModel.findById(req.params.userId);

    if (!target) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    assertClinicUserAccess(req.authUser!, target);

    if (target.role === UserRole.SUPER_ADMIN && req.authUser!.role !== UserRole.SUPER_ADMIN) {
      throw new AppError('You do not have access to this user', 403, 'FORBIDDEN');
    }

    Object.assign(target, req.body);

    if (req.body.isActive === false) {
      target.sessionVersion += 1;
      target.set('refreshSessions', []);
    }

    await target.save();
    sendSuccess(res, 200, 'User updated', { user: serializeUser(target) });
  } catch (error) {
    next(error);
  }
};

export const resetUserPassword: RequestHandler = async (req, res, next) => {
  try {
    const target = await UserModel.findById(req.params.userId);

    if (!target) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    assertClinicUserAccess(req.authUser!, target);
    const { user, defaultPassword } = await resetToDefaultPassword(target.id, req.authUser!.id);

    sendSuccess(res, 200, 'Password reset', {
      user: serializeUser(user),
      defaultPassword,
    });
  } catch (error) {
    next(error);
  }
};
