export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
export const MAX_PAGE_LIMIT = 100;

export interface PaginationOptions {
  page?: number;
  limit?: number;
}

export interface NormalizedPagination {
  page: number;
  limit: number;
  skip: number;
}

export function normalizePagination(
  options: PaginationOptions,
  defaultLimit = DEFAULT_LIMIT,
  maxLimit = MAX_PAGE_LIMIT,
): NormalizedPagination {
  const rawPage = Number(options.page ?? DEFAULT_PAGE);
  const rawLimit = Number(options.limit ?? defaultLimit);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : DEFAULT_PAGE;
  const boundedDefault = Math.min(Math.max(defaultLimit, 1), maxLimit);
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(Math.floor(rawLimit), maxLimit)
      : boundedDefault;

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
