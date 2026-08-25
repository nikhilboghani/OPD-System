import { env } from '@/config/env';
import { logger } from '@/config/logger';
import { hashPassword } from '@/modules/users/credential.service';
import { UserModel } from '@/modules/users/user.model';
import { UserRole } from '@/modules/users/user-role';

export const ensureSystemAdmin = async () => {
  const existingAdmin = await UserModel.exists({ role: UserRole.SUPER_ADMIN });

  if (existingAdmin) {
    return;
  }

  const passwordHash = await hashPassword(env.systemAdminPassword);

  const admin = await UserModel.create({
    firstName: env.systemAdminFirstName,
    lastName: env.systemAdminLastName,
    username: env.systemAdminUsername.trim().toLowerCase(),
    passwordHash,
    role: UserRole.SUPER_ADMIN,
    isActive: true,
  });

  logger.info({ userId: admin.id, username: admin.username }, 'system admin bootstrapped');
};
