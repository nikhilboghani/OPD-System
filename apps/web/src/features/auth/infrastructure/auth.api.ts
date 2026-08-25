import type { ApiSuccessResponse } from '@proctology-opd/shared';

import { httpClient } from '@/infrastructure/http/http-client';

import type { AuthSession, CurrentUser } from '../domain/auth.types';

type LoginInput = {
  username: string;
  password: string;
};

type ChangePasswordInput = {
  currentPassword: string;
  newPassword: string;
  confirmNewPassword: string;
};

export const authApi = {
  login: (input: LoginInput) =>
    httpClient.post<ApiSuccessResponse<AuthSession>, LoginInput>('/auth/login', input),
  refresh: () => httpClient.post<ApiSuccessResponse<AuthSession>, Record<string, never>>('/auth/refresh', {}),
  me: (accessToken: string) =>
    httpClient.get<ApiSuccessResponse<{ user: CurrentUser }>>('/auth/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),
  logout: (accessToken: string) =>
    httpClient.post<ApiSuccessResponse<null>, Record<string, never>>(
      '/auth/logout',
      {},
      { headers: { Authorization: `Bearer ${accessToken}` } },
    ),
  changePassword: (accessToken: string, input: ChangePasswordInput) =>
    httpClient.post<ApiSuccessResponse<null>, ChangePasswordInput>('/auth/change-password', input, {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),
};
