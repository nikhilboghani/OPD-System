import type { ReactNode } from 'react';

import { CloseIcon } from './IconButton';

type ModalProps = {
  children: ReactNode;
  title: string;
  onClose: () => void;
};

export const Modal = ({ children, title, onClose }: ModalProps) => (
  <div className="fixed inset-0 z-50 grid items-end bg-slate-950/40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:place-items-center sm:px-4 sm:py-6">
    <section className="max-h-[calc(100vh_-_1.5rem_-_env(safe-area-inset-top)_-_env(safe-area-inset-bottom))] w-full max-w-3xl overflow-y-auto overscroll-contain rounded-lg bg-white shadow-xl">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5 sm:px-5 sm:py-3">
        <h2 className="min-w-0 truncate pr-3 text-sm font-semibold text-slate-950 sm:text-base">
          {title}
        </h2>
        <button
          aria-label="Close modal"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50"
          onClick={onClose}
          type="button"
        >
          <CloseIcon />
        </button>
      </div>
      <div className="p-3.5 sm:p-5">{children}</div>
    </section>
  </div>
);
