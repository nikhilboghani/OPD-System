import { FaCloudUploadAlt, FaWifi } from 'react-icons/fa';

import { useOfflineQueueStore } from '@/shared/offline/offline-queue.store';
import { useNetworkStatusStore } from '@/stores/network-status.store';

export const SyncStatusBanner = () => {
  const isOnline = useNetworkStatusStore((state) => state.isOnline);
  const pendingCount = useOfflineQueueStore((state) => state.items.length);
  const isSyncing = useOfflineQueueStore((state) => state.isSyncing);

  if (pendingCount === 0 && isOnline) {
    return null;
  }

  const tone = isOnline
      ? 'border-sky-200 bg-sky-50 text-sky-800'
      : 'border-amber-200 bg-amber-50 text-amber-800';

  const Icon = isOnline ? FaCloudUploadAlt : FaWifi;
  const message = isSyncing
      ? `Syncing ${pendingCount} pending change${pendingCount === 1 ? '' : 's'}...`
      : isOnline
        ? `${pendingCount} offline change${pendingCount === 1 ? '' : 's'} pending. Sync will retry automatically.`
        : `Offline mode. ${pendingCount} change${pendingCount === 1 ? '' : 's'} will sync when online.`;

  return (
    <div className={`border-b px-3 py-2 text-sm font-medium sm:px-6 lg:px-8 ${tone}`}>
      <div className="flex min-w-0 items-start gap-2">
        <Icon className={`mt-0.5 shrink-0 ${isSyncing ? 'animate-pulse' : ''}`} aria-hidden="true" />
        <span className="min-w-0 break-words leading-5">{message}</span>
      </div>
    </div>
  );
};
