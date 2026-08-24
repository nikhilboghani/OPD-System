import { create } from 'zustand';

type NetworkStatusState = {
  isOnline: boolean;
  setOnlineStatus: (isOnline: boolean) => void;
};

export const useNetworkStatusStore = create<NetworkStatusState>((set) => ({
  isOnline: typeof navigator === 'undefined' ? true : navigator.onLine,
  setOnlineStatus: (isOnline) => set({ isOnline }),
}));
