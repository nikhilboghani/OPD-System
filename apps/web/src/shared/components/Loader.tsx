type LoaderProps = {
  label?: string;
  className?: string;
};

export const Loader = ({ className = '', label = 'Loading' }: LoaderProps) => (
  <div
    aria-label={label}
    className={`size-5 animate-spin rounded-full border-2 border-slate-300 border-t-teal-600 ${className}`}
  />
);

export const PageLoader = ({ label = 'Loading data' }: { label?: string }) => (
  <div className="grid min-h-[55vh] place-items-center px-4">
    <div className="flex w-full max-w-xs flex-col items-center rounded-lg border border-slate-200 bg-white px-5 py-6 text-center shadow-sm">
      <div className="grid h-12 w-12 place-items-center rounded-full bg-teal-50">
        <Loader className="size-7 border-[3px]" label={label} />
      </div>
      <p className="mt-3 text-sm font-semibold text-slate-900">{label}</p>
      <p className="mt-1 text-xs text-slate-500">Please wait</p>
    </div>
  </div>
);
