type LoaderProps = {
  label?: string;
  className?: string;
};

export const Loader = ({ className = '', label = 'Loading' }: LoaderProps) => (
  <div
    aria-label={label}
    className={`size-5 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600 ${className}`}
  />
);

export const PageLoader = ({ label = 'Loading data' }: { label?: string }) => (
  <div className="grid min-h-[55vh] place-items-center px-4">
    <Loader className="size-8 border-[3px]" label={label} />
  </div>
);
