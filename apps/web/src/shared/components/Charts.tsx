type ChartDatum = {
  label: string;
  value: number;
  color: string;
};

type DonutChartProps = {
  data: ChartDatum[];
  totalLabel: string;
};

type ColumnChartProps = {
  data: ChartDatum[];
};

export const DonutChart = ({ data, totalLabel }: DonutChartProps) => {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const circumference = 2 * Math.PI * 38;
  let offset = 0;

  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <svg className="h-44 w-44 shrink-0" viewBox="0 0 100 100">
        <circle cx="50" cy="50" fill="none" r="38" stroke="#e2e8f0" strokeWidth="12" />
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
              strokeLinecap="round"
              strokeWidth="12"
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
      <div className="min-w-0 flex-1 space-y-3">
        {data.map((item) => (
          <div className="flex items-center justify-between gap-3 text-sm" key={item.label}>
            <span className="flex items-center gap-2 text-slate-600">
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: item.color }} />
              {item.label}
            </span>
            <span className="font-semibold">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ColumnChart = ({ data }: ColumnChartProps) => {
  const max = Math.max(...data.map((item) => item.value), 1);

  return (
    <div className="h-64">
      <div className="flex h-52 items-end gap-4 border-b border-slate-200 px-2">
        {data.map((item) => (
          <div className="flex flex-1 flex-col items-center gap-2" key={item.label}>
            <span className="text-sm font-semibold">{item.value}</span>
            <div
              className="w-full max-w-16 rounded-t-md"
              style={{
                backgroundColor: item.color,
                height: `${Math.max(10, (item.value / max) * 160)}px`,
              }}
            />
          </div>
        ))}
      </div>
      <div className="mt-3 grid gap-2" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}>
        {data.map((item) => (
          <p className="truncate text-center text-xs font-medium text-slate-500" key={item.label}>
            {item.label}
          </p>
        ))}
      </div>
    </div>
  );
};
