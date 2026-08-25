import type { ApiSuccessResponse } from '@proctology-opd/shared';

import { useAuthStore } from '@/features/auth/application/auth.store';
import type { CurrentUser } from '@/features/auth/domain/auth.types';
import { httpClient } from '@/infrastructure/http/http-client';

export type Clinic = {
  id: string;
  name: string;
  phone: string;
  email?: string;
  registrationNumber?: string;
  address?: string;
  isActive: boolean;
  branchCount?: number;
  userCount?: number;
};

export type Branch = {
  id: string;
  clinicId: string;
  name: string;
  phone?: string;
  address: string;
  isActive: boolean;
};

export type CreateClinicInput = Pick<Clinic, 'name' | 'phone' | 'email' | 'registrationNumber' | 'address'> & {
  branches: Array<Omit<Branch, 'id' | 'clinicId' | 'isActive'>>;
};

export type CreateUserInput = {
  firstName: string;
  lastName: string;
  mobile?: string;
  email?: string;
  role: 'ADMIN' | 'DOCTOR' | 'RECEPTIONIST';
};

export type UpdateUserInput = Partial<CreateUserInput> & { isActive?: boolean };

const authHeaders = (): Record<string, string> => {
  const token = useAuthStore.getState().accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const trimOptional = (value?: string) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
};

const normalizeClinicInput = (input: CreateClinicInput): CreateClinicInput => ({
  name: input.name.trim(),
  phone: input.phone.trim(),
  email: trimOptional(input.email),
  registrationNumber: trimOptional(input.registrationNumber),
  address: trimOptional(input.address),
  branches: input.branches.map((branch) => ({
    name: branch.name.trim(),
    address: branch.address.trim(),
    phone: trimOptional(branch.phone),
  })),
});

const normalizeBranchInput = (input: Omit<Branch, 'id' | 'clinicId'>): Omit<Branch, 'id' | 'clinicId'> => ({
  name: input.name.trim(),
  address: input.address.trim(),
  phone: trimOptional(input.phone),
  isActive: input.isActive,
});

const normalizeUserInput = (input: CreateUserInput): CreateUserInput => ({
  firstName: input.firstName.trim(),
  lastName: input.lastName.trim(),
  mobile: trimOptional(input.mobile),
  email: trimOptional(input.email),
  role: input.role,
});

const normalizeUserUpdate = (input: UpdateUserInput): UpdateUserInput => ({
  ...input,
  firstName: trimOptional(input.firstName),
  lastName: trimOptional(input.lastName),
  mobile: trimOptional(input.mobile),
  email: trimOptional(input.email),
});

export const adminApi = {
  listClinics: () =>
    httpClient.get<ApiSuccessResponse<{ clinics: Clinic[] }>>('/clinics', { headers: authHeaders() }),
  createClinic: (input: CreateClinicInput) =>
    httpClient.post<ApiSuccessResponse<{ clinic: Clinic; branches: Branch[] }>, CreateClinicInput>(
      '/clinics',
      normalizeClinicInput(input),
      { headers: authHeaders() },
    ),
  getClinic: (clinicId: string) =>
    httpClient.get<ApiSuccessResponse<{ clinic: Clinic; branches: Branch[] }>>(`/clinics/${clinicId}`, {
      headers: authHeaders(),
    }),
  updateClinic: (clinicId: string, input: Partial<Clinic>) =>
    httpClient.put<ApiSuccessResponse<{ clinic: Clinic }>, Partial<Clinic>>(
      `/clinics/${clinicId}`,
      {
        ...input,
        name: trimOptional(input.name),
        phone: trimOptional(input.phone),
        email: trimOptional(input.email),
        registrationNumber: trimOptional(input.registrationNumber),
        address: trimOptional(input.address),
      },
      {
        headers: authHeaders(),
      },
    ),
  listClinicUsers: (clinicId: string) =>
    httpClient.get<ApiSuccessResponse<{ users: CurrentUser[] }>>(`/users/clinics/${clinicId}/users`, {
      headers: authHeaders(),
    }),
  listAllClinicUsers: (search = '') =>
    httpClient.get<ApiSuccessResponse<{ users: CurrentUser[] }>>(
      `/users/clinic-users?search=${encodeURIComponent(search)}`,
      { headers: authHeaders() },
    ),
  createClinicUser: (clinicId: string, input: CreateUserInput) =>
    httpClient.post<ApiSuccessResponse<{ user: CurrentUser; defaultPassword: string }>, CreateUserInput>(
      `/users/clinics/${clinicId}/users`,
      normalizeUserInput(input),
      { headers: authHeaders() },
    ),
  createBranch: (clinicId: string, input: Omit<Branch, 'id' | 'clinicId' | 'isActive'>) =>
    httpClient.post<ApiSuccessResponse<{ branch: Branch }>, Omit<Branch, 'id' | 'clinicId' | 'isActive'>>(
      `/clinics/${clinicId}/branches`,
      {
        name: input.name.trim(),
        address: input.address.trim(),
        phone: trimOptional(input.phone),
      },
      { headers: authHeaders() },
    ),
  updateBranch: (clinicId: string, branchId: string, input: Omit<Branch, 'id' | 'clinicId'>) =>
    httpClient.put<ApiSuccessResponse<{ branch: Branch }>, Omit<Branch, 'id' | 'clinicId'>>(
      `/clinics/${clinicId}/branches/${branchId}`,
      normalizeBranchInput(input),
      { headers: authHeaders() },
    ),
};

export const clinicUserApi = {
  list: (search = '') =>
    httpClient.get<ApiSuccessResponse<{ users: CurrentUser[] }>>(`/users?search=${encodeURIComponent(search)}`, {
      headers: authHeaders(),
    }),
  create: (input: CreateUserInput) =>
    httpClient.post<ApiSuccessResponse<{ user: CurrentUser; defaultPassword: string }>, CreateUserInput>(
      '/users',
      normalizeUserInput(input),
      { headers: authHeaders() },
    ),
  update: (userId: string, input: UpdateUserInput) =>
    httpClient.put<ApiSuccessResponse<{ user: CurrentUser }>, UpdateUserInput>(
      `/users/${userId}`,
      normalizeUserUpdate(input),
      {
        headers: authHeaders(),
      },
    ),
  resetPassword: (userId: string) =>
    httpClient.post<ApiSuccessResponse<{ user: CurrentUser; defaultPassword: string }>, Record<string, never>>(
      `/users/${userId}/reset-password`,
      {},
      { headers: authHeaders() },
    ),
};
