import { create } from 'zustand';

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

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: undefined,
  currentUser: undefined,
  isAuthenticated: false,
  isInitializing: true,
  initialize: async () => {
    try {
      const response = await authApi.refresh();
      set({
        accessToken: response.data.accessToken,
        currentUser: response.data.user,
        isAuthenticated: true,
        isInitializing: false,
      });
    } catch {
      set({ accessToken: undefined, currentUser: undefined, isAuthenticated: false, isInitializing: false });
    }
  },
  login: async (username, password) => {
    const response = await authApi.login({ username, password });
    set({ accessToken: response.data.accessToken, currentUser: response.data.user, isAuthenticated: true });
  },
  logout: async () => {
    const token = get().accessToken;

    if (token) {
      await authApi.logout(token).catch(() => undefined);
    }

    set({ accessToken: undefined, currentUser: undefined, isAuthenticated: false });
  },
  changePassword: async (currentPassword, newPassword, confirmNewPassword) => {
    const token = get().accessToken;

    if (!token) {
      throw new Error('Authentication required');
    }

    await authApi.changePassword(token, { currentPassword, newPassword, confirmNewPassword });
    set({ accessToken: undefined, currentUser: undefined, isAuthenticated: false });
  },
}));
