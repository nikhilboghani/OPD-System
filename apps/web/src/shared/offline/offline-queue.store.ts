import { create } from 'zustand';

import { useAuthStore } from '@/features/auth/application/auth.store';
import { axiosInstance } from '@/infrastructure/http/axios-http-client';

export type OfflineQueueItem = {
  id: string;
  method: 'POST' | 'PUT';
  url: string;
  body: unknown;
  label: string;
  createdAt: string;
};

type OfflineQueueState = {
  items: OfflineQueueItem[];
  isSyncing: boolean;
  lastSyncedAt?: string;
  lastError?: string;
  enqueue: (item: Omit<OfflineQueueItem, 'id' | 'createdAt'>) => OfflineQueueItem;
  remove: (id: string) => void;
  loadFromStorage: () => void;
  syncPending: () => Promise<number>;
};

const storageKey = 'opd.offline.queue.v1';

const createQueueId = () => `offline-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const readQueue = (): OfflineQueueItem[] => {
  if (typeof window === 'undefined') {
    return [];
  }

  const rawItems = window.localStorage.getItem(storageKey);

  if (!rawItems) {
    return [];
  }

  try {
    return JSON.parse(rawItems) as OfflineQueueItem[];
  } catch {
    window.localStorage.removeItem(storageKey);
    return [];
  }
};

const persistQueue = (items: OfflineQueueItem[]) => {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(storageKey, JSON.stringify(items));
};

export const useOfflineQueueStore = create<OfflineQueueState>((set, get) => ({
  items: readQueue(),
  isSyncing: false,
  lastSyncedAt: undefined,
  lastError: undefined,
  enqueue: (item) => {
    const queuedItem: OfflineQueueItem = {
      ...item,
      id: createQueueId(),
      createdAt: new Date().toISOString(),
    };

    set((state) => {
      const items = [...state.items, queuedItem];
      persistQueue(items);
      return { items, lastError: undefined };
    });

    return queuedItem;
  },
  remove: (id) =>
    set((state) => {
      const items = state.items.filter((item) => item.id !== id);
      persistQueue(items);
      return { items };
    }),
  loadFromStorage: () => set({ items: readQueue() }),
  syncPending: async () => {
    const { isSyncing, items } = get();
    const token = useAuthStore.getState().accessToken;

    if (isSyncing || items.length === 0 || !token || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      return 0;
    }

    set({ isSyncing: true, lastError: undefined });

    let syncedCount = 0;

    try {
      for (const item of get().items) {
        await axiosInstance.request({
          method: item.method,
          url: item.url,
          data: item.body,
          headers: { Authorization: `Bearer ${token}` },
        });

        get().remove(item.id);
        syncedCount += 1;
      }

      set({ isSyncing: false, lastSyncedAt: new Date().toISOString(), lastError: undefined });
      return syncedCount;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to sync offline changes.';
      set({ isSyncing: false, lastError: message });
      throw error;
    }
  },
}));
