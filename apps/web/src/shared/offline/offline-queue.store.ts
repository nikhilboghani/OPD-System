import { create } from 'zustand';

import { useAuthStore } from '@/features/auth/application/auth.store';
import { axiosInstance } from '@/infrastructure/http/axios-http-client';
import { offlineDb, type OfflineEntityType } from '@/shared/offline/offline-db';

export type OfflineQueueItem = {
  id: string;
  method: 'POST' | 'PUT' | 'DELETE';
  url: string;
  body: unknown;
  label: string;
  createdAt: string;
  entityType?: OfflineEntityType;
  clientEntityId?: string;
  relatedEntities?: Array<{
    entityType: OfflineEntityType;
    clientEntityId: string;
    responseCollectionKey: string;
    responseIndex: number;
  }>;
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
const idMapStorageKey = 'opd.offline.id-map.v1';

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

const readIdMapFallback = (): Record<string, string> => {
  if (typeof window === 'undefined') {
    return {};
  }

  const rawValue = window.localStorage.getItem(idMapStorageKey);

  if (!rawValue) {
    return {};
  }

  try {
    return JSON.parse(rawValue) as Record<string, string>;
  } catch {
    window.localStorage.removeItem(idMapStorageKey);
    return {};
  }
};

const writeIdMapFallback = (clientId: string, serverId: string) => {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(idMapStorageKey, JSON.stringify({ ...readIdMapFallback(), [clientId]: serverId }));
};

const loadIdMap = async () => {
  if (!offlineDb.isAvailable()) {
    return readIdMapFallback();
  }

  const maps = await offlineDb.getIdMaps();
  return maps.reduce<Record<string, string>>((accumulator, mapping) => {
    accumulator[mapping.clientId] = mapping.serverId;
    return accumulator;
  }, {});
};

const replaceMappedIds = (value: unknown, idMap: Record<string, string>): unknown => {
  if (typeof value === 'string') {
    return idMap[value] ?? value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => replaceMappedIds(item, idMap));
  }

  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, replaceMappedIds(item, idMap)]),
    );
  }

  return value;
};

const extractCreatedEntityId = (entityType: OfflineEntityType | undefined, responseData: unknown) => {
  if (!entityType || !responseData || typeof responseData !== 'object' || !('data' in responseData)) {
    return undefined;
  }

  const data = (responseData as { data?: Record<string, unknown> }).data;

  if (!data) {
    return undefined;
  }

  const entityKeys: Record<OfflineEntityType, string> = {
    clinic: 'clinic',
    branch: 'branch',
    user: 'user',
    'clinical-setting': 'setting',
    patient: 'patient',
    allergy: 'allergy',
    note: 'note',
    appointment: 'appointment',
    visit: 'visit',
    bill: 'bill',
  };
  const entity = data[entityKeys[entityType]];

  return entity && typeof entity === 'object' && 'id' in entity ? String(entity.id) : undefined;
};

const extractRelatedEntityId = (
  responseData: unknown,
  relatedEntity: NonNullable<OfflineQueueItem['relatedEntities']>[number],
) => {
  if (!responseData || typeof responseData !== 'object' || !('data' in responseData)) {
    return undefined;
  }

  const data = (responseData as { data?: Record<string, unknown> }).data;
  const collection = data?.[relatedEntity.responseCollectionKey];

  if (!Array.isArray(collection)) {
    return undefined;
  }

  const entity = collection[relatedEntity.responseIndex];

  return entity && typeof entity === 'object' && 'id' in entity ? String(entity.id) : undefined;
};

const saveIdMap = async (clientId: string, serverId: string, entityType: OfflineEntityType) => {
  if (clientId === serverId) {
    return;
  }

  if (offlineDb.isAvailable()) {
    await offlineDb.putIdMap({
      clientId,
      serverId,
      entityType,
      syncedAt: new Date().toISOString(),
    });
    return;
  }

  writeIdMapFallback(clientId, serverId);
};

const persistQueueItem = (item: OfflineQueueItem) => {
  persistQueue([...readQueue().filter((queuedItem) => queuedItem.id !== item.id), item]);

  if (!offlineDb.isAvailable()) {
    return;
  }

  void offlineDb.putQueueItem(item).catch(() => undefined);
};

const deletePersistedQueueItem = (id: string) => {
  persistQueue(readQueue().filter((item) => item.id !== id));

  if (!offlineDb.isAvailable()) {
    return;
  }

  void offlineDb.deleteQueueItem(id).catch(() => undefined);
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
      persistQueueItem(queuedItem);
      return { items, lastError: undefined };
    });

    return queuedItem;
  },
  remove: (id) =>
    set((state) => {
      const items = state.items.filter((item) => item.id !== id);
      deletePersistedQueueItem(id);
      return { items };
    }),
  loadFromStorage: () => {
    if (!offlineDb.isAvailable()) {
      set({ items: readQueue() });
      return;
    }

    void offlineDb.getQueueItems().then((items) => {
      const migratedItems = readQueue().filter(
        (localItem) => !items.some((indexedItem) => indexedItem.id === localItem.id),
      );

      migratedItems.forEach((item) => {
        void offlineDb.putQueueItem(item);
      });

      if (migratedItems.length > 0) {
        window.localStorage.removeItem(storageKey);
      }

      set({ items: [...items, ...migratedItems] });
    });
  },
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
        const idMap = await loadIdMap();
        const requestBody = item.method === 'DELETE' ? undefined : replaceMappedIds(item.body, idMap);
        const response = await axiosInstance.request({
          method: item.method,
          url: replaceMappedIds(item.url, idMap) as string,
          data: requestBody,
          headers: { Authorization: `Bearer ${token}`, 'Idempotency-Key': item.id },
        });
        const serverId = extractCreatedEntityId(item.entityType, response.data);

        if (item.clientEntityId && item.entityType && serverId) {
          await saveIdMap(item.clientEntityId, serverId, item.entityType);
        }

        for (const relatedEntity of item.relatedEntities ?? []) {
          const relatedServerId = extractRelatedEntityId(response.data, relatedEntity);

          if (relatedServerId) {
            await saveIdMap(relatedEntity.clientEntityId, relatedServerId, relatedEntity.entityType);
          }
        }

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
