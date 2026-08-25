import type { UserRole } from '@proctology-opd/shared';

export type CurrentUser = {
  id: string;
  clinicId?: string;
  firstName: string;
  lastName: string;
  username: string;
  role: UserRole;
  mobile?: string;
  email?: string;
  isActive: boolean;
};

export type AuthSession = {
  accessToken: string;
  user: CurrentUser;
};
