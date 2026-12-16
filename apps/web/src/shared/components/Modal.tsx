import type { ReactNode } from 'react';

import { CloseIcon } from './IconButton';

type ModalProps = {
  children: ReactNode;
  title: string;
  onClose: () => void;
};

export const Modal = ({ children, title, onClose }: ModalProps) => (
  <div className="clinic-modal fixed inset-0 z-50 grid grid-cols-[minmax(0,1fr)] items-end bg-slate-950/45 backdrop-blur-xs px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:place-items-center sm:px-4 sm:py-6">
    <section
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="max-h-[calc(100dvh_-_1.5rem_-_env(safe-area-inset-top)_-_env(safe-area-inset-bottom))] sm:max-h-[calc(100dvh_-_3rem)] w-full max-w-3xl overflow-y-auto overscroll-contain rounded-2xl bg-white shadow-xl"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-linear-to-r from-brand-50 to-white px-4 py-2.5 sm:px-5 sm:py-3">
        <h2 className="min-w-0 truncate pr-3 text-base font-bold tracking-tight text-slate-950 sm:text-lg">
          {title}
        </h2>
        <button
          aria-label="Close modal"
          className="grid size-11 shrink-0 place-items-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          onClick={onClose}
          type="button"
        >
          <CloseIcon />
        </button>
      </div>
      <div
        className="modal-body p-3.5 sm:p-5"
        onFocusCapture={(event) => {
          const field = event.target;
          if (
            event.currentTarget.contains(field) &&
            window.matchMedia('(max-width: 639px)').matches &&
            field.matches('input:not([type=file]), textarea')
          ) {
            requestAnimationFrame(() => {
              if (document.activeElement !== field) return;
              const bounds = field.getBoundingClientRect();
              if (bounds.bottom > window.innerHeight - 84 || bounds.top < 86)
                field.scrollIntoView({ block: 'center' });
            });
          }
        }}
        onSubmitCapture={(event) => {
          const form = event.target;
          if (form instanceof HTMLFormElement)
            requestAnimationFrame(() => {
              form.querySelector('[role=alert]')?.scrollIntoView({ block: 'center' });
            });
        }}
      >
        {children}
      </div>
    </section>
  </div>
);
