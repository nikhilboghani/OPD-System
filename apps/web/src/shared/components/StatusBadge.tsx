type StatusBadgeTone = 'success' | 'warning' | 'danger' | 'neutral';

type StatusBadgeProps = {
  children: string;
  tone: StatusBadgeTone;
};

const toneClasses: Record<StatusBadgeTone, string> = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  warning: 'border-amber-200 bg-amber-50 text-amber-700',
  danger: 'border-rose-200 bg-rose-50 text-rose-700',
  neutral: 'border-slate-200 bg-slate-50 text-slate-700',
};

export const StatusBadge = ({ children, tone }: StatusBadgeProps) => (
  <span
    className={`inline-flex min-h-8 items-center rounded-md border px-3 text-sm font-medium ${toneClasses[tone]}`}
  >
    {children}
  </span>
);
