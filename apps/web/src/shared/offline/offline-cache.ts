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
};
