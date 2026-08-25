import type { UserDocument } from '@/modules/users/user.model';

export const serializeUser = (user: UserDocument) => ({
  id: user.id,
  clinicId: user.clinicId?.toString(),
  firstName: user.firstName,
  lastName: user.lastName,
  username: user.username,
  role: user.role,
  mobile: user.mobile,
  email: user.email,
  isActive: user.isActive,
});
