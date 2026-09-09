import { offlineDb } from '@/shared/offline/offline-db';

const cachePrefix = 'opd.offline.cache.';

const isStorageAvailable = () => typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';

export const getOfflineCache = <TValue>(key: string): TValue | undefined => {
  if (!isStorageAvailable()) {
    return undefined;
  }

  const rawValue = window.localStorage.getItem(`${cachePrefix}${key}`);

  if (!rawValue) {
    return undefined;
  }

  try {
    return JSON.parse(rawValue) as TValue;
  } catch {
    window.localStorage.removeItem(`${cachePrefix}${key}`);
    return undefined;
  }
};

export const setOfflineCache = <TValue>(key: string, value: TValue) => {
  if (!isStorageAvailable()) {
    return;
  }

  window.localStorage.setItem(`${cachePrefix}${key}`, JSON.stringify(value));

  if (offlineDb.isAvailable()) {
    void offlineDb.putCacheEntry({ key, value, updatedAt: new Date().toISOString() });
  }
};

export const getOfflineCacheAsync = async <TValue>(key: string): Promise<TValue | undefined> => {
  if (offlineDb.isAvailable()) {
    try {
      const entry = await offlineDb.getCacheEntry<TValue>(key);

      if (entry) {
        return entry.value;
      }
    } catch {
      return getOfflineCache<TValue>(key);
    }
  }

  return getOfflineCache<TValue>(key);
};

export const setOfflineCacheAsync = async <TValue>(key: string, value: TValue) => {
  setOfflineCache(key, value);

  if (!offlineDb.isAvailable()) {
    return;
  }

  await offlineDb.putCacheEntry({ key, value, updatedAt: new Date().toISOString() });
};

export const getOfflineCacheKeys = (prefix: string) => {
  if (!isStorageAvailable()) {
    return [];
  }

  const fullPrefix = `${cachePrefix}${prefix}`;

  return Object.keys(window.localStorage)
    .filter((key) => key.startsWith(fullPrefix))
    .map((key) => key.slice(cachePrefix.length));
};
