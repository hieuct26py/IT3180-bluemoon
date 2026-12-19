const { PrismaAuditLogRepository } = require('../repositories/prisma/PrismaAuditLogRepository');
const { AppError } = require('../middlewares/errorHandler');
const {
  DEFAULT_PAGE,
  DEFAULT_LIMIT,
  MAX_LIMIT,
  buildPaginationMeta,
} = require('../lib/pagination');

function normalizeOptionalString(value) {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Service tra cứu nhật ký kiểm toán (AuditLog) có lọc và phân trang cho ADMIN.
 */
class AuditLogService {
  constructor({ auditLogRepository = new PrismaAuditLogRepository() } = {}) {
    this.auditLogRepository = auditLogRepository;
  }

  async listAuditLogs(query = {}) {
    const rawPage = Number(query.page);
    const rawLimit = Number(query.limit);
    const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : DEFAULT_PAGE;
    const limit =
      Number.isInteger(rawLimit) && rawLimit >= 1 ? Math.min(rawLimit, MAX_LIMIT) : DEFAULT_LIMIT;

    const actorId = normalizeOptionalString(query.actorId);
    const action = normalizeOptionalString(query.action);
    const entityType = normalizeOptionalString(query.entityType);
    const rawFrom = normalizeOptionalString(query.from);
    const rawTo = normalizeOptionalString(query.to);

    const fromDate = rawFrom ? new Date(rawFrom) : undefined;
    const toDate = rawTo ? new Date(rawTo) : undefined;

    if (fromDate && Number.isNaN(fromDate.getTime())) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Thời điểm bắt đầu (from) không hợp lệ');
    }
    if (toDate && Number.isNaN(toDate.getTime())) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Thời điểm kết thúc (to) không hợp lệ');
    }
    if (fromDate && toDate && toDate.getTime() < fromDate.getTime()) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Thời điểm kết thúc (to) không được trước thời điểm bắt đầu (from)'
      );
    }

    const { items, total } = await this.auditLogRepository.findMany({
      page,
      limit,
      actorId,
      action,
      entityType,
      from: fromDate ? fromDate.toISOString() : undefined,
      to: toDate ? toDate.toISOString() : undefined,
    });

    return {
      items,
      meta: buildPaginationMeta(total, page, limit),
    };
  }
}

module.exports = {
  AuditLogService,
};
