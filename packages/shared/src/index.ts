export type ApiSuccessResponse<TData> = {
  success: true;
  message: string;
  data: TData;
};

export type ApiErrorResponse<TDetails = unknown> = {
  success: false;
  message: string;
  code: string;
  details?: TDetails;
};

export type ApiResponse<TData, TDetails = unknown> =
  ApiSuccessResponse<TData> | ApiErrorResponse<TDetails>;

export const UserRole = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
  DOCTOR: 'DOCTOR',
  RECEPTIONIST: 'RECEPTIONIST',
} as const;

export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const clinicUserRoles = [UserRole.ADMIN, UserRole.DOCTOR, UserRole.RECEPTIONIST] as const;
