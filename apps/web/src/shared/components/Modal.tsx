import type { ReactNode } from 'react';

import { CloseIcon } from './IconButton';

type ModalProps = {
  children: ReactNode;
  title: string;
  onClose: () => void;
};

export const Modal = ({ children, title, onClose }: ModalProps) => (
  <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 px-4 py-6">
    <section className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-lg bg-white shadow-xl">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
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
      <div className="p-5">{children}</div>
    </section>
  </div>
);
