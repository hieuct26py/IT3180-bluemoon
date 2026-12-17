const { AppError } = require('../middlewares/errorHandler');
const { buildPaginationMeta, DEFAULT_LIMIT, DEFAULT_PAGE } = require('../lib/pagination');
const { PrismaApartmentRepository } = require('../repositories/prisma/PrismaApartmentRepository');

/**
 * Nghiệp vụ quản lý Căn hộ (FR-05).
 */
class ApartmentService {
  constructor(apartmentRepository = new PrismaApartmentRepository()) {
    this.apartmentRepository = apartmentRepository;
  }

  async listApartments(filters = {}) {
    const page = filters.page ?? DEFAULT_PAGE;
    const limit = filters.limit ?? DEFAULT_LIMIT;
    const { items, total } = await this.apartmentRepository.findMany({
      ...filters,
      page,
      limit,
    });

    return {
      items,
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async createApartment(payload) {
    const normalizedCode = String(payload.code).trim().toUpperCase();
    const existing = await this.apartmentRepository.findByCode(normalizedCode);

    if (existing) {
      throw new AppError(
        409,
        'DUPLICATE_ENTRY',
        `Mã căn hộ '${normalizedCode}' đã tồn tại trong hệ thống.`
      );
    }

    const apartment = await this.apartmentRepository.create({
      ...payload,
      code: normalizedCode,
    });

    return { apartment };
  }
}

module.exports = { ApartmentService };
