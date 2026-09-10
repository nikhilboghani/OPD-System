type BrandMarkProps = {
  compact?: boolean;
  inverse?: boolean;
};

export const BrandMark = ({ compact = false, inverse = false }: BrandMarkProps) => (
  <div className="inline-flex min-w-0 items-center gap-2.5">
    <img
      alt="CareFlow Clinic"
      className={`${compact ? 'h-9 w-9' : 'h-11 w-11'} shrink-0 rounded-xl`}
      src="/icons/careflow-mark.svg"
    />
    {!compact ? (
      <span className={`truncate text-base font-bold tracking-normal ${inverse ? 'text-white' : 'text-slate-900'}`}>
        CareFlow <span className={inverse ? 'text-teal-200' : 'text-teal-700'}>Clinic</span>
      </span>
    ) : null}
  </div>
);
