import { create } from 'zustand';
import axios from 'axios';

import { authApi } from '../infrastructure/auth.api';
import type { AuthSession, CurrentUser } from '../domain/auth.types';

type AuthState = {
  accessToken?: string;
  currentUser?: CurrentUser;
  isAuthenticated: boolean;
  isInitializing: boolean;
  renew: () => Promise<void>;
  endSession: () => void;
  initialize: () => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  changePassword: (
    currentPassword: string,
    newPassword: string,
    confirmNewPassword: string,
  ) => Promise<void>;
};

const sessionStorageKey = 'opd.auth.session.v1';

type CachedSession = {
  accessToken: string;
  currentUser: CurrentUser;
  savedAt: string;
};

const signedOutKey = 'opd.auth.signed-out';
const anonymous = {
  accessToken: undefined,
  currentUser: undefined,
  isAuthenticated: false,
  isInitializing: false,
};

function readCachedSession(): CachedSession | undefined {
  try {
    const raw = localStorage.getItem(sessionStorageKey);
    const cached: CachedSession | null = raw ? JSON.parse(raw) : null;
    if (cached?.currentUser?.id && cached.currentUser.role && cached.accessToken) return cached;
  } catch {
    // A missing or inaccessible cache must not prevent online sign-in.
  }
}

function signedOut() {
  try {
    return localStorage.getItem(signedOutKey) === '1';
  } catch {
    return false;
  }
}

function persist(session?: AuthSession) {
  try {
    if (!session) {
      localStorage.removeItem(sessionStorageKey);
      localStorage.setItem(signedOutKey, '1');
      return;
    }
    localStorage.removeItem(signedOutKey);
    const cached: CachedSession = {
      accessToken: session.accessToken,
      currentUser: session.user,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(sessionStorageKey, JSON.stringify(cached));
  } catch {
    // Keep online authentication usable even if the browser disallows storage.
  }
}

export const sameAccount = (a: CurrentUser, b: CurrentUser) =>
  a.id === b.id && a.clinicId === b.clinicId && a.role === b.role;

const unauthorized = (error: unknown) =>
  axios.isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0);

async function restore(): Promise<AuthSession | undefined> {
  if (signedOut()) return;
  const cached = readCachedSession();
  try {
    return (await authApi.refresh()).data;
  } catch (error) {
    if (!cached) return;
    if (axios.isAxiosError(error) && !error.response) {
      return { accessToken: cached.accessToken, user: cached.currentUser };
    }
    try {
      const { data } = await authApi.me(cached.accessToken);
      if (sameAccount(data.user, cached.currentUser))
        return { accessToken: cached.accessToken, user: data.user };
    } catch {
      // A rejected session cannot be restored from storage alone.
    }
  }
}

let generation = 0;
let startup: Promise<void> | undefined;
let renewal: Promise<void> | undefined;

export const useAuthStore = create<AuthState>((set, get) => {
  function accept(session: AuthSession) {
    persist(session);
    set({
      accessToken: session.accessToken,
      currentUser: session.user,
      isAuthenticated: true,
      isInitializing: false,
    });
  }
  function reset() {
    generation++;
    renewal = undefined;
    set(anonymous);
  }
  function endSession() {
    persist();
    reset();
  }
  return {
    ...anonymous,
    isInitializing: true,
    endSession,
    initialize: () => {
      if (!get().isInitializing) return Promise.resolve();
      const started = generation;
      startup ??= restore()
        .then((session) => {
          if (started !== generation) return;
          if (session) accept(session);
          else set(anonymous);
        })
        .finally(() => {
          startup = undefined;
        });
      return startup;
    },
    login: async (username, password) => {
      const attempt = ++generation;
      renewal = undefined;
      try {
        const response = await authApi.login({ username, password });
        if (attempt === generation) accept(response.data);
      } finally {
        if (attempt === generation && get().isInitializing) set({ isInitializing: false });
      }
    },
    renew: () => {
      const user = get().currentUser;
      if (!user) return Promise.resolve();
      if (renewal) return renewal;
      const started = generation;
      renewal = authApi
        .refresh()
        .then(({ data }) => {
          if (started !== generation) return;
          if (!sameAccount(user, data.user)) {
            reset();
            return;
          }
          accept(data);
        })
        .catch((error) => {
          if (started === generation && unauthorized(error)) endSession();
          throw error;
        })
        .finally(() => {
          if (started === generation) renewal = undefined;
        });
      return renewal;
    },
    logout: async () => {
      const token = get().accessToken;
      const started = generation;
      if (token) await authApi.logout(token).catch(() => undefined);
      if (started === generation) endSession();
    },
    changePassword: async (currentPassword, newPassword, confirmNewPassword) => {
      const token = get().accessToken;
      if (!token) throw new Error('Authentication required');
      const started = generation;
      await authApi.changePassword(token, { currentPassword, newPassword, confirmNewPassword });
      if (started === generation) endSession();
    },
  };
});

export function onSessionStorageChange(event: StorageEvent) {
  if (event.key !== sessionStorageKey && event.key !== signedOutKey && event.key !== null) return;
  const user = useAuthStore.getState().currentUser;
  if (!user) return;
  const cached = readCachedSession();
  if (!cached || signedOut() || !sameAccount(user, cached.currentUser)) {
    generation++;
    renewal = undefined;
    useAuthStore.setState(anonymous);
  }
}
