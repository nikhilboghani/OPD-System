import type { ApiSuccessResponse } from '@proctology-opd/shared';
import axios from 'axios';

import { useAuthStore } from '@/features/auth/application/auth.store';
import type { CurrentUser } from '@/features/auth/domain/auth.types';
import { httpClient } from '@/infrastructure/http/http-client';
import type { OfflineEntityType } from '@/shared/offline/offline-db';
import { getOfflineCache, getOfflineCacheAsync, setOfflineCache, setOfflineCacheAsync } from '@/shared/offline/offline-cache';
import { useOfflineQueueStore } from '@/shared/offline/offline-queue.store';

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

type ClinicDetailData = { clinic: Clinic; branches: Branch[] };
type UsersData = { users: CurrentUser[] };

const cacheKeys = {
  clinics: 'admin.clinics',
  clinicDetail: (clinicId: string) => `admin.clinic.${clinicId}`,
  clinicUsers: (clinicId: string) => `admin.clinic-users.${clinicId}`,
  allClinicUsers: (search: string) => `admin.all-clinic-users.${search.trim().toLowerCase()}`,
  workspaceUsers: (search: string) => `clinic.users.${search.trim().toLowerCase()}`,
};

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

const isOfflineMode = () => typeof navigator !== 'undefined' && !navigator.onLine;

const shouldUseOfflineFallback = (error: unknown) =>
  isOfflineMode() || (axios.isAxiosError(error) && !error.response);

const successResponse = <TData>(message: string, data: TData): ApiSuccessResponse<TData> => ({
  success: true,
  message,
  data,
});

const temporaryId = (prefix: string) => `${prefix}-offline-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const queueRequest = (
  method: 'POST' | 'PUT' | 'DELETE',
  url: string,
  body: unknown,
  label: string,
  metadata?: {
    entityType?: OfflineEntityType;
    clientEntityId?: string;
    relatedEntities?: Array<{
      entityType: OfflineEntityType;
      clientEntityId: string;
      responseCollectionKey: string;
      responseIndex: number;
    }>;
  },
) => useOfflineQueueStore.getState().enqueue({ method, url, body, label, ...metadata });

const readCachedClinics = () => getOfflineCache<ApiSuccessResponse<{ clinics: Clinic[] }>>(cacheKeys.clinics);

const patchClinicsCache = (patcher: (clinics: Clinic[]) => Clinic[]) => {
  const cached = readCachedClinics();

  if (!cached) {
    return;
  }

  setOfflineCache(cacheKeys.clinics, {
    ...cached,
    data: { clinics: patcher(cached.data.clinics) },
  });
};

const patchUsersCache = (key: string, patcher: (users: CurrentUser[]) => CurrentUser[]) => {
  const cached = getOfflineCache<ApiSuccessResponse<UsersData>>(key);

  if (!cached) {
    return;
  }

  setOfflineCache(key, {
    ...cached,
    data: { users: patcher(cached.data.users) },
  });
};

const prependUserCache = (key: string, user: CurrentUser) => {
  const cached = getOfflineCache<ApiSuccessResponse<UsersData>>(key);

  setOfflineCache(
    key,
    successResponse(cached?.message ?? 'Offline users', {
      users: [user, ...(cached?.data.users ?? [])],
    }),
  );
};

const createPendingUser = (input: CreateUserInput, clinicId?: string): CurrentUser => ({
  id: temporaryId('user'),
  clinicId,
  firstName: input.firstName,
  lastName: input.lastName,
  username: `pending-${input.firstName.toLowerCase()}-${input.lastName.toLowerCase()}`.replace(/\s+/g, '-'),
  role: input.role,
  mobile: input.mobile,
  email: input.email,
  isActive: true,
});

const listWithCache = async <TData>(
  url: string,
  cacheKey: string,
  fallbackData?: TData,
): Promise<ApiSuccessResponse<TData>> => {
  try {
    const response = await httpClient.get<ApiSuccessResponse<TData>>(url, { headers: authHeaders() });
    await setOfflineCacheAsync(cacheKey, response);
    return response;
  } catch (error) {
    const cached = await getOfflineCacheAsync<ApiSuccessResponse<TData>>(cacheKey);

    if (cached && shouldUseOfflineFallback(error)) {
      return cached;
    }

    if (fallbackData !== undefined && shouldUseOfflineFallback(error)) {
      return successResponse('Offline data not loaded yet', fallbackData);
    }

    throw error;
  }
};

export const adminApi = {
  listClinics: () =>
    listWithCache<{ clinics: Clinic[] }>('/clinics', cacheKeys.clinics, { clinics: [] }),
  createClinic: async (input: CreateClinicInput) => {
    const body = normalizeClinicInput(input);
    const url = '/clinics';

    const createOfflineResponse = () => {
      const clinic: Clinic = {
        id: temporaryId('clinic'),
        name: body.name,
        phone: body.phone,
        email: body.email,
        registrationNumber: body.registrationNumber,
        address: body.address,
        isActive: true,
        branchCount: body.branches.length,
        userCount: 0,
      };
      const branches: Branch[] = body.branches.map((branch) => ({
        id: temporaryId('branch'),
        clinicId: clinic.id,
        name: branch.name,
        phone: branch.phone,
        address: branch.address,
        isActive: true,
      }));

      queueRequest('POST', url, body, `Create clinic ${body.name}`, {
        entityType: 'clinic',
        clientEntityId: clinic.id,
        relatedEntities: branches.map((branch, index) => ({
          entityType: 'branch',
          clientEntityId: branch.id,
          responseCollectionKey: 'branches',
          responseIndex: index,
        })),
      });
      setOfflineCache(
        cacheKeys.clinics,
        successResponse(readCachedClinics()?.message ?? 'Offline clinics', {
          clinics: [clinic, ...(readCachedClinics()?.data.clinics ?? [])],
        }),
      );
      setOfflineCache(cacheKeys.clinicDetail(clinic.id), successResponse('Offline clinic details', { clinic, branches }));

      return successResponse('Clinic saved offline and queued for sync', { clinic, branches });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      const response = await httpClient.post<ApiSuccessResponse<{ clinic: Clinic; branches: Branch[] }>, CreateClinicInput>(
        url,
        body,
        { headers: authHeaders() },
      );
      patchClinicsCache((clinics) => [response.data.clinic, ...clinics]);
      return response;
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
  getClinic: (clinicId: string) =>
    listWithCache<ClinicDetailData>(`/clinics/${clinicId}`, cacheKeys.clinicDetail(clinicId)),
  updateClinic: async (clinicId: string, input: Partial<Clinic>) => {
    const body: Partial<Clinic> = {
      ...input,
      name: trimOptional(input.name),
      phone: trimOptional(input.phone),
      email: trimOptional(input.email),
      registrationNumber: trimOptional(input.registrationNumber),
      address: trimOptional(input.address),
    };
    const url = `/clinics/${clinicId}`;

    const createOfflineResponse = () => {
      const cachedDetail = getOfflineCache<ApiSuccessResponse<ClinicDetailData>>(cacheKeys.clinicDetail(clinicId));
      const existingClinic = cachedDetail?.data.clinic ?? readCachedClinics()?.data.clinics.find((clinic) => clinic.id === clinicId);
      const clinic: Clinic = {
        id: clinicId,
        name: body.name ?? existingClinic?.name ?? '',
        phone: body.phone ?? existingClinic?.phone ?? '',
        email: body.email ?? existingClinic?.email,
        registrationNumber: body.registrationNumber ?? existingClinic?.registrationNumber,
        address: body.address ?? existingClinic?.address,
        isActive: body.isActive ?? existingClinic?.isActive ?? true,
        branchCount: existingClinic?.branchCount,
        userCount: existingClinic?.userCount,
      };

      queueRequest('PUT', url, body, `Update clinic ${clinic.name || clinicId}`);
      patchClinicsCache((clinics) => clinics.map((item) => (item.id === clinicId ? { ...item, ...clinic } : item)));

      if (cachedDetail) {
        setOfflineCache(cacheKeys.clinicDetail(clinicId), {
          ...cachedDetail,
          data: { ...cachedDetail.data, clinic: { ...cachedDetail.data.clinic, ...clinic } },
        });
      }

      return successResponse('Clinic update saved offline and queued for sync', { clinic });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      const response = await httpClient.put<ApiSuccessResponse<{ clinic: Clinic }>, Partial<Clinic>>(url, body, {
        headers: authHeaders(),
      });
      patchClinicsCache((clinics) => clinics.map((clinic) => (clinic.id === clinicId ? response.data.clinic : clinic)));
      return response;
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
  listClinicUsers: (clinicId: string) =>
    listWithCache<UsersData>(`/users/clinics/${clinicId}/users`, cacheKeys.clinicUsers(clinicId), { users: [] }),
  listAllClinicUsers: (search = '') =>
    listWithCache<UsersData>(
      `/users/clinic-users?search=${encodeURIComponent(search)}`,
      cacheKeys.allClinicUsers(search),
      { users: [] },
    ),
  createClinicUser: async (clinicId: string, input: CreateUserInput) => {
    const body = normalizeUserInput(input);
    const url = `/users/clinics/${clinicId}/users`;

    const createOfflineResponse = () => {
      const user = createPendingUser(body, clinicId);
      queueRequest('POST', url, body, `Create user ${body.firstName} ${body.lastName}`, { entityType: 'user', clientEntityId: user.id });
      prependUserCache(cacheKeys.clinicUsers(clinicId), user);
      prependUserCache(cacheKeys.allClinicUsers(''), user);
      patchClinicsCache((clinics) =>
        clinics.map((clinic) =>
          clinic.id === clinicId ? { ...clinic, userCount: (clinic.userCount ?? 0) + 1 } : clinic,
        ),
      );

      return successResponse('User saved offline and queued for sync', { user, defaultPassword: 'Will generate after sync' });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      return await httpClient.post<ApiSuccessResponse<{ user: CurrentUser; defaultPassword: string }>, CreateUserInput>(
        url,
        body,
        { headers: authHeaders() },
      );
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
  createBranch: async (clinicId: string, input: Omit<Branch, 'id' | 'clinicId' | 'isActive'>) => {
    const body = {
      name: input.name.trim(),
      address: input.address.trim(),
      phone: trimOptional(input.phone),
    };
    const url = `/clinics/${clinicId}/branches`;

    const createOfflineResponse = () => {
      const branch: Branch = {
        id: temporaryId('branch'),
        clinicId,
        name: body.name,
        address: body.address,
        phone: body.phone,
        isActive: true,
      };
      const cachedDetail = getOfflineCache<ApiSuccessResponse<ClinicDetailData>>(cacheKeys.clinicDetail(clinicId));

      queueRequest('POST', url, body, `Create branch ${body.name}`, { entityType: 'branch', clientEntityId: branch.id });
      patchClinicsCache((clinics) =>
        clinics.map((clinic) =>
          clinic.id === clinicId ? { ...clinic, branchCount: (clinic.branchCount ?? 0) + 1 } : clinic,
        ),
      );

      if (cachedDetail) {
        setOfflineCache(cacheKeys.clinicDetail(clinicId), {
          ...cachedDetail,
          data: { ...cachedDetail.data, branches: [...cachedDetail.data.branches, branch] },
        });
      }

      return successResponse('Branch saved offline and queued for sync', { branch });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      return await httpClient.post<ApiSuccessResponse<{ branch: Branch }>, Omit<Branch, 'id' | 'clinicId' | 'isActive'>>(
        url,
        body,
        { headers: authHeaders() },
      );
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
  updateBranch: async (clinicId: string, branchId: string, input: Omit<Branch, 'id' | 'clinicId'>) => {
    const body = normalizeBranchInput(input);
    const url = `/clinics/${clinicId}/branches/${branchId}`;

    const createOfflineResponse = () => {
      const branch: Branch = { ...body, id: branchId, clinicId };
      const cachedDetail = getOfflineCache<ApiSuccessResponse<ClinicDetailData>>(cacheKeys.clinicDetail(clinicId));

      queueRequest('PUT', url, body, `Update branch ${body.name}`);

      if (cachedDetail) {
        setOfflineCache(cacheKeys.clinicDetail(clinicId), {
          ...cachedDetail,
          data: {
            ...cachedDetail.data,
            branches: cachedDetail.data.branches.map((item) => (item.id === branchId ? branch : item)),
          },
        });
      }

      return successResponse('Branch update saved offline and queued for sync', { branch });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      return await httpClient.put<ApiSuccessResponse<{ branch: Branch }>, Omit<Branch, 'id' | 'clinicId'>>(
        url,
        body,
        { headers: authHeaders() },
      );
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
};

export const clinicUserApi = {
  list: (search = '') =>
    listWithCache<UsersData>(`/users?search=${encodeURIComponent(search)}`, cacheKeys.workspaceUsers(search), { users: [] }),
  create: async (input: CreateUserInput) => {
    const body = normalizeUserInput(input);
    const url = '/users';

    const createOfflineResponse = () => {
      const user = createPendingUser(body, useAuthStore.getState().currentUser?.clinicId);
      queueRequest('POST', url, body, `Create user ${body.firstName} ${body.lastName}`, { entityType: 'user', clientEntityId: user.id });
      prependUserCache(cacheKeys.workspaceUsers(''), user);

      return successResponse('User saved offline and queued for sync', { user, defaultPassword: 'Will generate after sync' });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      return await httpClient.post<ApiSuccessResponse<{ user: CurrentUser; defaultPassword: string }>, CreateUserInput>(
        url,
        body,
        { headers: authHeaders() },
      );
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
  update: async (userId: string, input: UpdateUserInput) => {
    const body = normalizeUserUpdate(input);
    const url = `/users/${userId}`;

    const createOfflineResponse = () => {
      const cachedUser =
        getOfflineCache<ApiSuccessResponse<UsersData>>(cacheKeys.workspaceUsers(''))?.data.users.find((user) => user.id === userId) ??
        getOfflineCache<ApiSuccessResponse<UsersData>>(cacheKeys.allClinicUsers(''))?.data.users.find((user) => user.id === userId);
      const user: CurrentUser = {
        id: userId,
        clinicId: cachedUser?.clinicId,
        firstName: body.firstName ?? cachedUser?.firstName ?? '',
        lastName: body.lastName ?? cachedUser?.lastName ?? '',
        username: cachedUser?.username ?? `pending-user-${userId}`,
        role: body.role ?? cachedUser?.role ?? 'DOCTOR',
        mobile: body.mobile ?? cachedUser?.mobile,
        email: body.email ?? cachedUser?.email,
        isActive: body.isActive ?? cachedUser?.isActive ?? true,
      };

      queueRequest('PUT', url, body, `Update user ${user.firstName} ${user.lastName}`);
      patchUsersCache(cacheKeys.workspaceUsers(''), (users) => users.map((item) => (item.id === userId ? { ...item, ...user } : item)));
      patchUsersCache(cacheKeys.allClinicUsers(''), (users) => users.map((item) => (item.id === userId ? { ...item, ...user } : item)));

      if (user.clinicId) {
        patchUsersCache(cacheKeys.clinicUsers(user.clinicId), (users) => users.map((item) => (item.id === userId ? { ...item, ...user } : item)));
      }

      return successResponse('User update saved offline and queued for sync', { user });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      return await httpClient.put<ApiSuccessResponse<{ user: CurrentUser }>, UpdateUserInput>(url, body, {
        headers: authHeaders(),
      });
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
  resetPassword: (userId: string) =>
    httpClient.post<ApiSuccessResponse<{ user: CurrentUser; defaultPassword: string }>, Record<string, never>>(
      `/users/${userId}/reset-password`,
      {},
      { headers: authHeaders() },
    ),
};
