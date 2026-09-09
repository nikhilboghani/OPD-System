import { create } from 'zustand';
import axios from 'axios';

import { authApi } from '../infrastructure/auth.api';
import type { CurrentUser } from '../domain/auth.types';

type AuthState = {
  accessToken?: string;
  currentUser?: CurrentUser;
  isAuthenticated: boolean;
  isInitializing: boolean;
  initialize: () => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string, confirmNewPassword: string) => Promise<void>;
};

const sessionStorageKey = 'opd.auth.session.v1';

type CachedSession = {
  accessToken: string;
  currentUser: CurrentUser;
  savedAt: string;
};

const readCachedSession = (): CachedSession | undefined => {
  if (typeof window === 'undefined') {
    return undefined;
  }

  const rawSession = window.localStorage.getItem(sessionStorageKey);

  if (!rawSession) {
    return undefined;
  }

  try {
    return JSON.parse(rawSession) as CachedSession;
  } catch {
    window.localStorage.removeItem(sessionStorageKey);
    return undefined;
  }
};

const writeCachedSession = (session: CachedSession) => {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(sessionStorageKey, JSON.stringify(session));
};

const clearCachedSession = () => {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.removeItem(sessionStorageKey);
};

const cachedSessionState = (session: CachedSession) => {
  writeCachedSession({ ...session, savedAt: new Date().toISOString() });
  return {
    accessToken: session.accessToken,
    currentUser: session.currentUser,
    isAuthenticated: true,
    isInitializing: false,
  };
};

const isOfflineFallbackAllowed = (error: unknown) =>
  (typeof navigator !== 'undefined' && !navigator.onLine) || (axios.isAxiosError(error) && !error.response);

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: undefined,
  currentUser: undefined,
  isAuthenticated: false,
  isInitializing: true,
  initialize: async () => {
    try {
      const response = await authApi.refresh();
      writeCachedSession({
        accessToken: response.data.accessToken,
        currentUser: response.data.user,
        savedAt: new Date().toISOString(),
      });
      set({
        accessToken: response.data.accessToken,
        currentUser: response.data.user,
        isAuthenticated: true,
        isInitializing: false,
      });
    } catch (error) {
      const cachedSession = readCachedSession();

      if (cachedSession && isOfflineFallbackAllowed(error)) {
        set(cachedSessionState(cachedSession));
        return;
      }

      if (cachedSession) {
        try {
          const response = await authApi.me(cachedSession.accessToken);
          set(cachedSessionState({ ...cachedSession, currentUser: response.data.user }));
          return;
        } catch {
          // Cached access tokens are only trusted after the API confirms them.
        }
      }

      clearCachedSession();
      set({ accessToken: undefined, currentUser: undefined, isAuthenticated: false, isInitializing: false });
    }
  },
  login: async (username, password) => {
    const response = await authApi.login({ username, password });
    writeCachedSession({
      accessToken: response.data.accessToken,
      currentUser: response.data.user,
      savedAt: new Date().toISOString(),
    });
    set({ accessToken: response.data.accessToken, currentUser: response.data.user, isAuthenticated: true });
  },
  logout: async () => {
    const token = get().accessToken;

    if (token) {
      await authApi.logout(token).catch(() => undefined);
    }

    clearCachedSession();
    set({ accessToken: undefined, currentUser: undefined, isAuthenticated: false });
  },
  changePassword: async (currentPassword, newPassword, confirmNewPassword) => {
    const token = get().accessToken;

    if (!token) {
      throw new Error('Authentication required');
    }

    await authApi.changePassword(token, { currentPassword, newPassword, confirmNewPassword });
    clearCachedSession();
    set({ accessToken: undefined, currentUser: undefined, isAuthenticated: false });
  },
}));
