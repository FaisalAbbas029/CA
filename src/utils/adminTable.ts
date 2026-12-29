export interface PaginationResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
}

export function paginateItems<T>(
  list: T[],
  requestedPage: number,
  pageSize: number,
): PaginationResult<T> {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const totalItems = list.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const page = Math.min(Math.max(1, Math.floor(requestedPage || 1)), totalPages);
  const offset = (page - 1) * safeSize;
  const items = list.slice(offset, offset + safeSize);
  const startIndex = totalItems === 0 ? 0 : offset + 1;
  const endIndex = totalItems === 0 ? 0 : offset + items.length;

  return {
    items,
    page,
    pageSize: safeSize,
    totalItems,
    totalPages,
    startIndex,
    endIndex,
  };
}

export function matchesSearchQuery(
  query: string,
  fields: Array<string | number | null | undefined>,
): boolean {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  return fields.some((field) =>
    field != null ? String(field).toLowerCase().includes(normalized) : false,
  );
}

export function getVisiblePageNumbers(
  currentPage: number,
  totalPages: number,
  maxButtons = 5,
): number[] {
  if (totalPages <= 1) return [1];
  const count = Math.min(Math.max(1, maxButtons), totalPages);
  let start = Math.max(1, currentPage - Math.floor(count / 2));
  let end = start + count - 1;
  if (end > totalPages) {
    end = totalPages;
    start = Math.max(1, end - count + 1);
  }
  const pages: number[] = [];
  for (let i = start; i <= end; i += 1) {
    pages.push(i);
  }
  return pages;
}

export function formatAdminRelativeTime(isoDate: string): string {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return isoDate;
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString();
}
