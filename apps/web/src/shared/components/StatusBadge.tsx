type StatusBadgeTone = 'success' | 'warning' | 'danger' | 'neutral' | 'info';

type StatusBadgeProps = {
  children: string;
  tone: StatusBadgeTone;
};

const toneClasses: Record<StatusBadgeTone, string> = {
  success: 'bg-emerald-50 text-emerald-700',
  warning: 'bg-amber-50 text-amber-700',
  danger: 'bg-rose-50 text-rose-700',
  info: 'bg-brand-50 text-brand-700',
  neutral: 'bg-slate-100 text-slate-700',
};

export const StatusBadge = ({ children, tone }: StatusBadgeProps) => (
  <span
    className={`inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold ${toneClasses[tone]}`}
  >
    <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
    {children}
  </span>
);
