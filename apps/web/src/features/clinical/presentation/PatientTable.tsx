import { useRef, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Pagination } from '@/shared/components/Pagination';

const pageSize = 10;

type PatientTableProps<T> = {
  label: string;
  headings: ReactNode;
  records: T[];
  renderRow: (record: T) => ReactNode;
};

export function PatientTable<T>({ label, headings, records, renderRow }: PatientTableProps<T>) {
  const [params, setParams] = useSearchParams();
  const table = useRef<HTMLTableElement>(null);
  const requested = Number(params.get('page'));
  const last = Math.max(1, Math.ceil(records.length / pageSize));
  const page = Number.isSafeInteger(requested) && requested > 0 ? Math.min(requested, last) : 1;
  const start = (page - 1) * pageSize;

  function changePage(nextPage: number) {
    const next = new URLSearchParams(params);
    if (nextPage === 1) next.delete('page');
    else next.set('page', String(nextPage));
    setParams(next, { replace: true });
    if (table.current && table.current.getBoundingClientRect().top < 72)
      table.current.scrollIntoView({ block: 'start' });
  }

  return (
    <div className="patient-table overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <table
        ref={table}
        aria-label={label}
        className="w-full table-fixed scroll-mt-20 text-left text-[13px] wrap-anywhere sm:text-sm"
      >
        <thead className="text-xs text-slate-600">
          <tr>{headings}</tr>
        </thead>
        <tbody>{records.slice(start, start + pageSize).map(renderRow)}</tbody>
      </table>
      {last > 1 && (
        <Pagination
          currentPage={page}
          pageSize={pageSize}
          totalItems={records.length}
          onPageChange={changePage}
        />
      )}
    </div>
  );
}
