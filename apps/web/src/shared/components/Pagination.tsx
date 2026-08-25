type PaginationProps = {
  currentPage: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
};

export const Pagination = ({ currentPage, pageSize, totalItems, onPageChange }: PaginationProps) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const start = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const end = Math.min(currentPage * pageSize, totalItems);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm">
      <p className="text-slate-500">
        Showing {start} to {end} of {totalItems}
      </p>
      <div className="flex items-center gap-2">
        <button
          className="rounded-md border border-slate-200 px-3 py-2 font-medium text-slate-600 disabled:opacity-50"
          disabled={currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)}
          type="button"
        >
          Previous
        </button>
        {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
          <button
            className={`grid h-9 w-9 place-items-center rounded-md border text-sm font-semibold ${
              page === currentPage
                ? 'border-teal-700 bg-teal-700 text-white'
                : 'border-slate-200 text-slate-600'
            }`}
            key={page}
            onClick={() => onPageChange(page)}
            type="button"
          >
            {page}
          </button>
        ))}
        <button
          className="rounded-md border border-slate-200 px-3 py-2 font-medium text-slate-600 disabled:opacity-50"
          disabled={currentPage === totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          type="button"
        >
          Next
        </button>
      </div>
    </div>
  );
};
