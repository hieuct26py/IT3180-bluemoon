const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/**
 * Chuẩn hóa metadata phân trang thống nhất theo OpenAPI (`{ total, page, limit, totalPages }`).
 */
function buildPaginationMeta(total, page = DEFAULT_PAGE, limit = DEFAULT_LIMIT) {
  const safeTotal = Math.max(0, Number(total) || 0);
  const safeLimit = Math.max(1, Number(limit) || DEFAULT_LIMIT);
  const safePage = Math.max(1, Number(page) || DEFAULT_PAGE);

  return {
    total: safeTotal,
    page: safePage,
    limit: safeLimit,
    totalPages: safeTotal === 0 ? 0 : Math.ceil(safeTotal / safeLimit),
  };
}

/**
 * Chuyển chuỗi rỗng hoặc null từ query string về undefined để tránh Zod coerce sai kiểu.
 */
function emptyToUndefined(value) {
  if (value === '' || value === null || value === undefined) {
    return undefined;
  }
  return value;
}

module.exports = {
  DEFAULT_PAGE,
  DEFAULT_LIMIT,
  MAX_LIMIT,
  buildPaginationMeta,
  emptyToUndefined,
};
