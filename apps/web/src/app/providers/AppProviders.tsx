import { type ReactNode, useEffect } from 'react';

import { useAuthStore } from '@/features/auth/application/auth.store';
import { ToastViewport } from '@/shared/components/ToastViewport';
import { useNetworkStatusStore } from '@/stores/network-status.store';

type AppProvidersProps = {
  children: ReactNode;
};

export const AppProviders = ({ children }: AppProvidersProps) => {
  const setOnlineStatus = useNetworkStatusStore((state) => state.setOnlineStatus);
  const initializeAuth = useAuthStore((state) => state.initialize);

  useEffect(() => {
    void initializeAuth();
  }, [initializeAuth]);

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

  return (
    <>
      {children}
      <ToastViewport />
    </>
  );
};
