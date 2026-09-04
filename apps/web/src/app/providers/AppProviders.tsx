import { type ReactNode, useEffect } from 'react';

import { useAuthStore } from '@/features/auth/application/auth.store';
import { ToastViewport } from '@/shared/components/ToastViewport';
import { useToastStore } from '@/shared/components/toast.store';
import { useOfflineQueueStore } from '@/shared/offline/offline-queue.store';
import { useNetworkStatusStore } from '@/stores/network-status.store';

type AppProvidersProps = {
  children: ReactNode;
};

export const AppProviders = ({ children }: AppProvidersProps) => {
  const accessToken = useAuthStore((state) => state.accessToken);
  const setOnlineStatus = useNetworkStatusStore((state) => state.setOnlineStatus);
  const isOnline = useNetworkStatusStore((state) => state.isOnline);
  const pendingCount = useOfflineQueueStore((state) => state.items.length);
  const loadOfflineQueue = useOfflineQueueStore((state) => state.loadFromStorage);
  const syncPending = useOfflineQueueStore((state) => state.syncPending);
  const initializeAuth = useAuthStore((state) => state.initialize);
  const showSuccess = useToastStore((state) => state.success);
  const showError = useToastStore((state) => state.error);

  useEffect(() => {
    void initializeAuth();
  }, [initializeAuth]);

  useEffect(() => {
    loadOfflineQueue();
  }, [loadOfflineQueue]);

  useEffect(() => {
    const syncOnlineStatus = () => {
      setOnlineStatus(navigator.onLine);
    };

    window.addEventListener('online', syncOnlineStatus);
    window.addEventListener('offline', syncOnlineStatus);
    syncOnlineStatus();

    return () => {
      window.removeEventListener('online', syncOnlineStatus);
      window.removeEventListener('offline', syncOnlineStatus);
    };
  }, [setOnlineStatus]);

  useEffect(() => {
    if (!isOnline || !accessToken || pendingCount === 0) {
      return;
    }

    void syncPending()
      .then((syncedCount) => {
        if (syncedCount > 0) {
          showSuccess(`${syncedCount} offline change${syncedCount === 1 ? '' : 's'} synced successfully.`);
        }
      })
      .catch(() => {
        showError('Some offline changes could not sync. They will stay pending until the next retry.');
      });
  }, [accessToken, isOnline, pendingCount, showError, showSuccess, syncPending]);

  return (
    <>
      {children}
      <ToastViewport />
    </>
  );
};
