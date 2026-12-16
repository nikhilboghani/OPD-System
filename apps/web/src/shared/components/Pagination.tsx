import { NextIcon, PreviousIcon } from './IconButton';

type PaginationProps = {
  currentPage: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
};

export const Pagination = ({
  currentPage,
  pageSize,
  totalItems,
  onPageChange,
}: PaginationProps) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const start = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const end = Math.min(currentPage * pageSize, totalItems);
  const visiblePages = Array.from({ length: totalPages }, (_, index) => index + 1).filter(
    (page) => page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1,
  );

  return (
    <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-2 py-2 text-xs">
      <p className="min-w-0 truncate text-slate-500">
        Showing {start} to {end} of {totalItems}
      </p>
      <div className="flex shrink-0 items-center justify-center gap-1.5">
        <button
          aria-label="Previous page"
          className="grid h-8 w-8 place-items-center rounded-md border border-slate-200 text-slate-600 disabled:opacity-50"
          disabled={currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)}
          title="Previous"
          type="button"
        >
          <PreviousIcon />
        </button>
        <div className="hidden items-center gap-1 sm:flex">
          {visiblePages.map((page, index) => {
            const previousPage = visiblePages[index - 1];
            const hasGap = previousPage !== undefined && page - previousPage > 1;

            return (
              <span className="inline-flex items-center gap-1" key={page}>
                {hasGap ? <span className="px-1 text-slate-400">...</span> : null}
                <button
                  className={`grid h-8 w-8 place-items-center rounded-md border text-xs font-semibold ${
                    page === currentPage
                      ? 'border-brand-700 bg-brand-700 text-white'
                      : 'border-slate-200 text-slate-600'
                  }`}
                  onClick={() => onPageChange(page)}
                  type="button"
                >
                  {page}
                </button>
              </span>
            );
          })}
        </div>
        <span className="min-w-12 text-center font-semibold text-slate-600 sm:hidden">
          {currentPage}/{totalPages}
        </span>
        <button
          aria-label="Next page"
          className="grid h-8 w-8 place-items-center rounded-md border border-slate-200 text-slate-600 disabled:opacity-50"
          disabled={currentPage === totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          title="Next"
          type="button"
        >
          <NextIcon />
        </button>
      </div>
    </div>
  );
};
