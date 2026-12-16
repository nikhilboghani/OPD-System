type ChartDatum = {
  label: string;
  value: number;
  color: string;
};

type DonutChartProps = {
  data: ChartDatum[];
  totalLabel: string;
};

type BarChartProps = {
  data: ChartDatum[];
};

export const DonutChart = ({ data, totalLabel }: DonutChartProps) => {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const circumference = 2 * Math.PI * 38;
  let offset = 0;

  return (
    <div className="flex flex-wrap items-center justify-center gap-4">
      <svg className="size-32 shrink-0 xl:size-40" viewBox="0 0 100 100">
        <circle cx="50" cy="50" fill="none" r="38" stroke="#edf2f5" strokeWidth="10" />
        {data.map((item) => {
          const length = total > 0 ? (item.value / total) * circumference : 0;
          const dashOffset = offset;
          offset -= length;

          return (
            <circle
              cx="50"
              cy="50"
              fill="none"
              key={item.label}
              r="38"
              stroke={item.color}
              strokeDasharray={`${length} ${circumference - length}`}
              strokeDashoffset={dashOffset}
              strokeLinecap="butt"
              strokeWidth="10"
              transform="rotate(-90 50 50)"
            />
          );
        })}
        <text className="fill-slate-950 text-[14px] font-bold" textAnchor="middle" x="50" y="48">
          {total}
        </text>
        <text className="fill-slate-500 text-[6px]" textAnchor="middle" x="50" y="58">
          {totalLabel}
        </text>
      </svg>
      <div className="min-w-36 flex-1 space-y-3">
        {data.map((item) => (
          <div className="flex items-center justify-between gap-3 text-sm" key={item.label}>
            <span className="flex items-center gap-2 text-slate-600">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: item.color }} />
              {item.label}
            </span>
            <span className="font-semibold">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const BarChart = ({ data }: BarChartProps) => {
  const max = Math.max(...data.map((item) => item.value), 1);

  return (
    <div className="space-y-4">
      {data.map((item, index) => (
        <div
          key={index}
          className="grid grid-cols-[minmax(0,2fr)_3fr_auto] items-center gap-3 text-sm"
        >
          <span className="truncate font-medium text-slate-600" title={item.label}>
            {item.label}
          </span>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full"
              style={{ backgroundColor: item.color, width: (item.value / max) * 100 + '%' }}
            />
          </div>
          <span className="min-w-5 text-right font-bold tabular-nums">{item.value}</span>
        </div>
      ))}
    </div>
  );
};
