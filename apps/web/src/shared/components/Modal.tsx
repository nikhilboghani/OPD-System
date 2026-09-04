import type { ReactNode } from 'react';

import { CloseIcon } from './IconButton';

type ModalProps = {
  children: ReactNode;
  title: string;
  onClose: () => void;
};

export const Modal = ({ children, title, onClose }: ModalProps) => (
  <div className="fixed inset-0 z-50 grid items-end bg-slate-950/40 px-3 py-3 sm:place-items-center sm:px-4 sm:py-6">
    <section className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-lg bg-white shadow-xl">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-5 sm:py-4">
        <h2 className="text-lg font-semibold">{title}</h2>
        <button
          aria-label="Close modal"
          className="grid h-9 w-9 place-items-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50"
          onClick={onClose}
          type="button"
        >
          <CloseIcon />
        </button>
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  </div>
);
