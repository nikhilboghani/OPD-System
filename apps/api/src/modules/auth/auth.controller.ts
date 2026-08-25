import type { RequestHandler } from 'express';

import { logger } from '@/config/logger';
import { ClinicModel } from '@/modules/clinics/clinic.model';
import {
  buildDefaultPassword,
  hashPassword,
  validateSelectedPassword,
  verifyPassword,
} from '@/modules/users/credential.service';
import { serializeUser } from '@/modules/users/user.serializer';
import { UserModel, type UserDocument } from '@/modules/users/user.model';
import { UserRole } from '@/modules/users/user-role';
import { AppError } from '@/shared/errors/AppError';
import { sendSuccess } from '@/shared/utils/api-response';

import {
  createAccessToken,
  createRefreshToken,
  getCookieValue,
  getRefreshExpiry,
  hashRefreshToken,
  refreshCookieName,
  refreshCookieOptions,
} from './token.service';

const invalidLoginError = () =>
  new AppError('Invalid username or password', 401, 'INVALID_CREDENTIALS');

const createSession = async (user: UserDocument) => {
  const refreshToken = createRefreshToken();
  const expiresAt = getRefreshExpiry();
  user.refreshSessions.push({ tokenHash: hashRefreshToken(refreshToken), expiresAt, createdAt: new Date() });
  user.lastLoginAt = new Date();
  await user.save();

  return { accessToken: createAccessToken(user), refreshToken };
};

export const login: RequestHandler = async (req, res, next) => {
  try {
    const { username, password } = req.body as { username: string; password: string };
    const user = await UserModel.findOne({ username }).select('+passwordHash');

    if (!user || !user.isActive) {
      throw invalidLoginError();
    }

    if (user.role !== UserRole.SUPER_ADMIN) {
      const clinic = user.clinicId ? await ClinicModel.findById(user.clinicId) : null;

      if (!clinic?.isActive) {
        throw invalidLoginError();
      }
    }

    const passwordMatches = await verifyPassword(password, user.passwordHash);

    if (!passwordMatches) {
      throw invalidLoginError();
    }

    const { accessToken, refreshToken } = await createSession(user);
    logger.info({ userId: user.id, role: user.role }, 'login success');
    res.cookie(refreshCookieName, refreshToken, refreshCookieOptions);
    sendSuccess(res, 200, 'Login successful', { accessToken, user: serializeUser(user) });
  } catch (error) {
    next(error);
  }
};

export const refresh: RequestHandler = async (req, res, next) => {
  try {
    const refreshToken = getCookieValue(req.headers.cookie, refreshCookieName);

    if (!refreshToken) {
      throw new AppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED');
    }

    const tokenHash = hashRefreshToken(refreshToken);
    const user = await UserModel.findOne({
      isActive: true,
      'refreshSessions.tokenHash': tokenHash,
      'refreshSessions.expiresAt': { $gt: new Date() },
    });

    if (!user) {
      throw new AppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED');
    }

    if (user.role !== UserRole.SUPER_ADMIN) {
      const clinic = user.clinicId ? await ClinicModel.findById(user.clinicId) : null;

      if (!clinic?.isActive) {
        throw new AppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED');
      }
    }

    sendSuccess(res, 200, 'Session refreshed', {
      accessToken: createAccessToken(user),
      user: serializeUser(user),
    });
  } catch (error) {
    next(error);
  }
};

export const me: RequestHandler = (req, res) => {
  sendSuccess(res, 200, 'Current user loaded', { user: serializeUser(req.authUser!) });
};

export const logout: RequestHandler = async (req, res, next) => {
  try {
    const refreshToken = getCookieValue(req.headers.cookie, refreshCookieName);

    if (req.authUser && refreshToken) {
      req.authUser.set(
        'refreshSessions',
        req.authUser.refreshSessions.filter(
        (session) => session.tokenHash !== hashRefreshToken(refreshToken),
        ),
      );
      await req.authUser.save();
      logger.info({ userId: req.authUser.id }, 'logout');
    }

    res.clearCookie(refreshCookieName, { path: '/api/v1/auth' });
    sendSuccess(res, 200, 'Logged out', null);
  } catch (error) {
    next(error);
  }
};

export const changePassword: RequestHandler = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body as {
      currentPassword: string;
      newPassword: string;
    };
    const user = req.authUser!;

    if (!(await verifyPassword(currentPassword, user.passwordHash))) {
      throw new AppError('Current password is incorrect', 400, 'INVALID_CURRENT_PASSWORD');
    }

    if (!validateSelectedPassword(newPassword)) {
      throw new AppError(
        'Password must be at least 8 characters with a letter and number',
        400,
        'WEAK_PASSWORD',
      );
    }

    user.passwordHash = await hashPassword(newPassword);
    user.passwordResetVersion += 1;
    user.sessionVersion += 1;
    user.set('refreshSessions', []);
    await user.save();
    logger.info({ userId: user.id }, 'password changed');
    res.clearCookie(refreshCookieName, { path: '/api/v1/auth' });
    sendSuccess(res, 200, 'Password changed', null);
  } catch (error) {
    next(error);
  }
};

export const resetToDefaultPassword = async (userId: string, actorId: string) => {
  const user = await UserModel.findById(userId);

  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  const defaultPassword = buildDefaultPassword(user.lastName);
  user.passwordHash = await hashPassword(defaultPassword);
  user.passwordResetVersion += 1;
  user.sessionVersion += 1;
  user.set('refreshSessions', []);
  await user.save();
  logger.info({ userId: user.id, actorId }, 'password reset');

  return { user, defaultPassword };
};
