export const BrandMark = ({ subtitle }: { subtitle?: string }) => (
  <div className="inline-flex min-w-0 items-center gap-2.5">
    <img
      alt=""
      className={subtitle ? 'size-10 shrink-0' : 'size-12 shrink-0'}
      src="/icons/velora-mark.svg"
    />
    <div className="min-w-0">
      <p
        className={`font-bold leading-none tracking-[-0.055em] text-brand-950 ${subtitle ? 'text-2xl' : 'text-[2rem]'}`}
      >
        Velora
      </p>
      {subtitle && <p className="mt-1 truncate text-xs text-slate-500">{subtitle}</p>}
    </div>
  </div>
);
