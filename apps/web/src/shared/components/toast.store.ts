import { create } from 'zustand';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export type Toast = {
  id: string;
  variant: ToastVariant;
  title?: string;
  message: string;
};

type ToastInput = {
  variant?: ToastVariant;
  title?: string;
  message: string;
  duration?: number;
};

type ToastState = {
  toasts: Toast[];
  showToast: (input: ToastInput) => string;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
  success: (message: string, title?: string) => string;
  error: (message: string, title?: string) => string;
  warning: (message: string, title?: string) => string;
  info: (message: string, title?: string) => string;
};

const defaultDurationByVariant: Record<ToastVariant, number> = {
  success: 4000,
  error: 7000,
  warning: 5500,
  info: 4500,
};

const createToastId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  showToast: ({ duration, message, title, variant = 'info' }) => {
    const id = createToastId();

    set((state) => ({
      toasts: [...state.toasts, { id, message, title, variant }].slice(-4),
    }));

    const toastDuration = duration ?? defaultDurationByVariant[variant];

    if (toastDuration > 0) {
      window.setTimeout(() => get().dismissToast(id), toastDuration);
    }

    return id;
  },
  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((toast) => toast.id !== id),
    })),
  clearToasts: () => set({ toasts: [] }),
  success: (message, title = 'Success') => get().showToast({ message, title, variant: 'success' }),
  error: (message, title = 'Error') => get().showToast({ message, title, variant: 'error' }),
  warning: (message, title = 'Warning') => get().showToast({ message, title, variant: 'warning' }),
  info: (message, title = 'Info') => get().showToast({ message, title, variant: 'info' }),
}));
