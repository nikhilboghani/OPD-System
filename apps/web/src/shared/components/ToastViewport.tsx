import {
  FaCheckCircle,
  FaExclamationCircle,
  FaExclamationTriangle,
  FaInfoCircle,
  FaTimes,
} from 'react-icons/fa';

import { useToastStore, type ToastVariant } from './toast.store';

const variantClasses: Record<ToastVariant, string> = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  error: 'border-rose-200 bg-rose-50 text-rose-900',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  info: 'border-sky-200 bg-sky-50 text-sky-900',
};

const iconClasses: Record<ToastVariant, string> = {
  success: 'text-emerald-600',
  error: 'text-rose-600',
  warning: 'text-amber-600',
  info: 'text-sky-600',
};

const icons = {
  success: FaCheckCircle,
  error: FaExclamationCircle,
  warning: FaExclamationTriangle,
  info: FaInfoCircle,
};

export const ToastViewport = () => {
  const toasts = useToastStore((state) => state.toasts);
  const dismissToast = useToastStore((state) => state.dismissToast);

  return (
    <div
      aria-live="polite"
      aria-relevant="additions removals"
      className="fixed right-4 top-4 z-[70] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-3"
    >
      {toasts.map((toast) => {
        const Icon = icons[toast.variant];

        return (
          <section
            className={`flex items-start gap-3 rounded-lg border p-4 shadow-lg ${variantClasses[toast.variant]}`}
            key={toast.id}
            role={toast.variant === 'error' ? 'alert' : 'status'}
          >
            <Icon aria-hidden="true" className={`mt-0.5 h-5 w-5 shrink-0 ${iconClasses[toast.variant]}`} />
            <div className="min-w-0 flex-1">
              {toast.title ? <p className="text-sm font-semibold">{toast.title}</p> : null}
              <p className="mt-1 break-words text-sm leading-5">{toast.message}</p>
            </div>
            <button
              aria-label="Close notification"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-current opacity-70 hover:bg-white/60 hover:opacity-100"
              onClick={() => dismissToast(toast.id)}
              type="button"
            >
              <FaTimes aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </section>
        );
      })}
    </div>
  );
};
