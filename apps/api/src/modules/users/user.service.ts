import { Types } from 'mongoose';

import { logger } from '@/config/logger';
import { ClinicModel } from '@/modules/clinics/clinic.model';
import {
  buildDefaultPassword,
  generateUniqueUsername,
  hashPassword,
} from '@/modules/users/credential.service';
import { UserModel, type UserDocument } from '@/modules/users/user.model';
import { UserRole, type UserRole as UserRoleType } from '@/modules/users/user-role';
import { AppError } from '@/shared/errors/AppError';

type CreateClinicUserInput = {
  clinicId: string;
  firstName: string;
  lastName: string;
  mobile?: string;
  email?: string;
  role: Exclude<UserRoleType, 'SUPER_ADMIN'>;
  createdBy: string;
};

export const createClinicUser = async (input: CreateClinicUserInput) => {
  const clinic = await ClinicModel.findOne({ _id: input.clinicId, isActive: true });

  if (!clinic) {
    throw new AppError('Clinic not found or inactive', 404, 'CLINIC_NOT_FOUND');
  }

  const username = await generateUniqueUsername(input.firstName, input.lastName);
  const defaultPassword = buildDefaultPassword(input.lastName);
  const passwordHash = await hashPassword(defaultPassword);

  const user = await UserModel.create({
    clinicId: new Types.ObjectId(input.clinicId),
    firstName: input.firstName,
    lastName: input.lastName,
    mobile: input.mobile,
    email: input.email,
    role: input.role,
    username,
    passwordHash,
    createdBy: new Types.ObjectId(input.createdBy),
  });

  logger.info(
    { userId: user.id, clinicId: input.clinicId, role: input.role, createdBy: input.createdBy },
    'clinic user created',
  );

  return { user, defaultPassword };
};

export const assertClinicUserAccess = (actor: UserDocument, target: UserDocument) => {
  if (actor.role === UserRole.SUPER_ADMIN) {
    return;
  }

  if (
    actor.role !== UserRole.ADMIN ||
    !actor.clinicId ||
    !target.clinicId ||
    actor.clinicId.toString() !== target.clinicId.toString()
  ) {
    throw new AppError('You do not have access to this user', 403, 'FORBIDDEN');
  }
};
