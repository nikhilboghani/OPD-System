import axios, { type InternalAxiosRequestConfig } from 'axios';
import type { ApiErrorResponse } from '@proctology-opd/shared';

import { axiosInstance } from '@/infrastructure/http/axios-http-client';
import { onSessionStorageChange, useAuthStore } from './auth.store';

type SessionRequest = InternalAxiosRequestConfig & { sessionRetry?: boolean };

export function installSessionHandling() {
  const owners = new WeakMap<SessionRequest, number>();
  let session = 0;
  const unsubscribe = useAuthStore.subscribe((state, previous) => {
    if (state.isAuthenticated !== previous.isAuthenticated) session++;
  });

  const request = axiosInstance.interceptors.request.use(
    (config) => {
      const token = useAuthStore.getState().accessToken;
      if (token && config.headers.Authorization === 'Bearer ' + token) owners.set(config, session);
      return config;
    },
    undefined,
    { synchronous: true },
  );

  const response = axiosInstance.interceptors.response.use(undefined, async (error: unknown) => {
    if (!axios.isAxiosError<ApiErrorResponse>(error)) throw error;
    const config: SessionRequest | undefined = error.config;
    if (!config || owners.get(config) !== session || config.signal?.aborted) throw error;
    const state = useAuthStore.getState();
    if (error.response?.status === 403 && error.response.data?.code === 'CLINIC_INACTIVE') {
      state.endSession();
      throw error;
    }
    if (error.response?.status !== 401 || error.response.data?.code !== 'AUTHENTICATION_REQUIRED')
      throw error;
    if (config.sessionRetry) {
      if (config.headers.Authorization === 'Bearer ' + state.accessToken) state.endSession();
      throw error;
    }

    // Concurrent requests share one renewal. Late 401s can use the already renewed token.
    if (config.headers.Authorization === 'Bearer ' + state.accessToken) {
      try {
        await state.renew();
      } catch {
        throw error;
      }
    }
    const token = useAuthStore.getState().accessToken;
    if (!token || owners.get(config) !== session || config.signal?.aborted) throw error;
    config.sessionRetry = true;
    config.headers.set('Authorization', 'Bearer ' + token);
    return axiosInstance.request(config);
  });
  window.addEventListener('storage', onSessionStorageChange);
  return () => {
    unsubscribe();
    window.removeEventListener('storage', onSessionStorageChange);
    axiosInstance.interceptors.request.eject(request);
    axiosInstance.interceptors.response.eject(response);
  };
}
