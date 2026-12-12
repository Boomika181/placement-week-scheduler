export const MAX_PAGE_LIMIT = 100;
export const DEFAULT_PAGE_LIMIT = 20;

export interface PaginationParams {
  enabled: boolean;
  page: number;
  limit: number;
  skip: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export class PaginationValidationError extends Error {
  statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = 'PaginationValidationError';
  }
}

function parsePositiveInt(value: unknown, fieldName: string): number {
  const raw = String(value).trim();
  if (!/^\d+$/.test(raw)) {
    throw new PaginationValidationError(
      `Invalid query parameter "${fieldName}": must be a positive integer.`
    );
  }
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new PaginationValidationError(
      `Invalid query parameter "${fieldName}": must be >= 1.`
    );
  }
  return parsed;
}

export function parsePaginationQuery(query: {
  page?: unknown;
  limit?: unknown;
}): PaginationParams {
  const hasPage = query.page !== undefined && query.page !== '';
  const hasLimit = query.limit !== undefined && query.limit !== '';

  if (!hasPage && !hasLimit) {
    return { enabled: false, page: 1, limit: MAX_PAGE_LIMIT, skip: 0 };
  }

  const page = hasPage ? parsePositiveInt(query.page, 'page') : 1;
  const limit = hasLimit ? parsePositiveInt(query.limit, 'limit') : DEFAULT_PAGE_LIMIT;

  if (limit > MAX_PAGE_LIMIT) {
    throw new PaginationValidationError(
      `Invalid query parameter "limit": maximum allowed page size is ${MAX_PAGE_LIMIT}.`
    );
  }

  return {
    enabled: true,
    page,
    limit,
    skip: (page - 1) * limit,
  };
}

export function buildPaginationMeta(
  total: number,
  page: number,
  limit: number
): PaginationMeta {
  const safeLimit = Math.max(1, limit);
  const totalPages = total === 0 ? 0 : Math.ceil(total / safeLimit);
  return {
    page,
    limit: safeLimit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1 && totalPages > 0,
  };
}
