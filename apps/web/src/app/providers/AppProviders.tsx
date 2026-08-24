import { type ReactNode, useEffect } from 'react';

import { useNetworkStatusStore } from '@/stores/network-status.store';

type AppProvidersProps = {
  children: ReactNode;
};

export const AppProviders = ({ children }: AppProvidersProps) => {
  const setOnlineStatus = useNetworkStatusStore((state) => state.setOnlineStatus);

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

  return children;
};
