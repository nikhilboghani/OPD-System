const dbName = 'opd-offline-db';
const dbVersion = 2;
const queueStore = 'queue';
const idMapStore = 'idMap';
const cacheStore = 'cache';

export type OfflineEntityType =
  | 'clinic'
  | 'branch'
  | 'user'
  | 'clinical-setting'
  | 'patient'
  | 'allergy'
  | 'note'
  | 'appointment'
  | 'visit'
  | 'bill';

export type OfflineIdMap = {
  clientId: string;
  serverId: string;
  entityType: OfflineEntityType;
  syncedAt: string;
};

export type OfflineCacheEntry<TValue = unknown> = {
  key: string;
  value: TValue;
  updatedAt: string;
};

export type PersistedQueueItem = {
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

const openOfflineDb = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(dbName, dbVersion);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(queueStore)) {
        const store = db.createObjectStore(queueStore, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt');
      }

      if (!db.objectStoreNames.contains(idMapStore)) {
        db.createObjectStore(idMapStore, { keyPath: 'clientId' });
      }

      if (!db.objectStoreNames.contains(cacheStore)) {
        db.createObjectStore(cacheStore, { keyPath: 'key' });
      }
    };

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });

const runStore = async <TResult>(
  storeName: string,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<TResult>,
) => {
  const db = await openOfflineDb();

  return new Promise<TResult>((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const request = run(transaction.objectStore(storeName));

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
};

export const offlineDb = {
  isAvailable: () => typeof indexedDB !== 'undefined',
  getQueueItems: async () => {
    const items = await runStore<PersistedQueueItem[]>(queueStore, 'readonly', (store) => store.getAll());
    return items.sort((first, second) => first.createdAt.localeCompare(second.createdAt));
  },
  putQueueItem: (item: PersistedQueueItem) =>
    runStore<IDBValidKey>(queueStore, 'readwrite', (store) => store.put(item)),
  deleteQueueItem: (id: string) =>
    runStore<undefined>(queueStore, 'readwrite', (store) => store.delete(id)),
  putIdMap: (mapping: OfflineIdMap) =>
    runStore<IDBValidKey>(idMapStore, 'readwrite', (store) => store.put(mapping)),
  getIdMaps: () => runStore<OfflineIdMap[]>(idMapStore, 'readonly', (store) => store.getAll()),
  putCacheEntry: <TValue>(entry: OfflineCacheEntry<TValue>) =>
    runStore<IDBValidKey>(cacheStore, 'readwrite', (store) => store.put(entry)),
  getCacheEntry: <TValue>(key: string) =>
    runStore<OfflineCacheEntry<TValue> | undefined>(cacheStore, 'readonly', (store) => store.get(key)),
  getCacheEntries: <TValue>() =>
    runStore<OfflineCacheEntry<TValue>[]>(cacheStore, 'readonly', (store) => store.getAll()),
};
