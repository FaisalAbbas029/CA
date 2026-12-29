import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getVisiblePageNumbers } from '../../utils/adminTable';

interface AdminPaginationProps {
  page: number;
  totalPages: number;
  totalItems: number;
  startIndex: number;
  endIndex: number;
  label?: string;
  onPageChange: (nextPage: number) => void;
}

export function AdminPagination({
  page,
  totalPages,
  totalItems,
  startIndex,
  endIndex,
  label = 'records',
  onPageChange,
}: AdminPaginationProps) {
  if (totalItems === 0) return null;

  const pages = getVisiblePageNumbers(page, totalPages, 5);

  return (
    <div className="mt-4 flex flex-col gap-3 border-t border-[#EAEAEA] pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-[#777777] tabular-nums">
        Showing <span className="font-semibold text-[#111111]">{startIndex}</span>–
        <span className="font-semibold text-[#111111]">{endIndex}</span> of{' '}
        <span className="font-semibold text-[#111111]">{totalItems}</span> {label}
      </p>

      {totalPages > 1 && (
        <div className="flex flex-wrap items-center gap-1.5" role="navigation" aria-label="Pagination">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label="Previous page"
            className="inline-flex h-8 items-center gap-1 rounded-md border border-[#EAEAEA] bg-white px-2.5 text-xs font-semibold text-[#111111] hover:border-[#C9A227] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span className="hidden min-[380px]:inline">Prev</span>
          </button>

          {pages.map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => onPageChange(num)}
              aria-current={num === page ? 'page' : undefined}
              className={`h-8 min-w-[2rem] rounded-md px-2 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                num === page
                  ? 'bg-[#111111] text-[#E4C76B] border border-[#111111]'
                  : 'border border-[#EAEAEA] bg-white text-[#111111] hover:border-[#C9A227]'
              }`}
            >
              {num}
            </button>
          ))}

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label="Next page"
            className="inline-flex h-8 items-center gap-1 rounded-md border border-[#EAEAEA] bg-white px-2.5 text-xs font-semibold text-[#111111] hover:border-[#C9A227] disabled:opacity-40 cursor-pointer"
          >
            <span className="hidden min-[380px]:inline">Next</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
