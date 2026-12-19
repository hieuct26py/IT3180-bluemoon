const { AppError } = require('../middlewares/errorHandler');
const {
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_LIMIT,
  buildPaginationMeta,
} = require('../lib/pagination');
const { PrismaInvoiceRepository } = require('../repositories/prisma/PrismaInvoiceRepository');

/**
 * Nghiệp vụ tra cứu Hóa đơn theo kỳ thu, hộ khẩu và khoản mục thu hộ (FR-14).
 */
class InvoiceService {
  constructor({ invoiceRepository = new PrismaInvoiceRepository() } = {}) {
    this.invoiceRepository = invoiceRepository;
  }

  async listInvoices(filters = {}) {
    const safePage = Math.max(1, Number(filters.page) || DEFAULT_PAGE);
    const safeLimit = Math.min(Math.max(1, Number(filters.limit) || DEFAULT_LIMIT), MAX_LIMIT);
    const normalizedSearch =
      filters.search && String(searchValue(filters.search)).trim()
        ? String(filters.search).trim()
        : undefined;

    const { items, total } = await this.invoiceRepository.findMany({
      ...filters,
      search: normalizedSearch,
      page: safePage,
      limit: safeLimit,
    });

    return {
      items,
      meta: buildPaginationMeta(total, safePage, safeLimit),
    };
  }

  async getInvoiceById(id) {
    const invoice = await this.invoiceRepository.findById(id);
    if (!invoice) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy hóa đơn yêu cầu.');
    }

    return { invoice };
  }
}

function searchValue(val) {
  return val ?? '';
}

module.exports = { InvoiceService };
