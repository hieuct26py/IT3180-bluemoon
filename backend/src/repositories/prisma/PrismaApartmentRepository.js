const { PrismaService } = require('../../lib/prisma');
const { DEFAULT_LIMIT, DEFAULT_PAGE } = require('../../lib/pagination');
const { IApartmentRepository } = require('../interfaces/IApartmentRepository');

const APARTMENT_SELECT = Object.freeze({
  id: true,
  code: true,
  floor: true,
  areaSqm: true,
  type: true,
  status: true,
  createdAt: true,
  updatedAt: true,
});

/**
 * Prisma implementation cho IApartmentRepository.
 */
class PrismaApartmentRepository extends IApartmentRepository {
  constructor(prismaClient = PrismaService.getInstance()) {
    super();
    this.prisma = prismaClient;
  }

  async findMany({ page = DEFAULT_PAGE, limit = DEFAULT_LIMIT, search, floor, type, status } = {}) {
    const where = {};

    if (floor !== undefined) {
      where.floor = floor;
    }
    if (type) {
      where.type = type;
    }
    if (status) {
      where.status = status;
    }
    if (search && String(search).trim()) {
      const keyword = String(search).trim();
      where.code = { contains: keyword, mode: 'insensitive' };
    }

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.prisma.apartment.findMany({
        where,
        select: APARTMENT_SELECT,
        orderBy: [{ floor: 'asc' }, { code: 'asc' }],
        skip,
        take: limit,
      }),
      this.prisma.apartment.count({ where }),
    ]);

    return { items, total };
  }

  async findById(id) {
    return this.prisma.apartment.findUnique({
      where: { id },
      select: APARTMENT_SELECT,
    });
  }

  async findByCode(code) {
    return this.prisma.apartment.findUnique({
      where: { code },
      select: APARTMENT_SELECT,
    });
  }

  async create(data) {
    return this.prisma.apartment.create({
      data,
      select: APARTMENT_SELECT,
    });
  }

  async update(id, data) {
    return this.prisma.apartment.update({
      where: { id },
      data,
      select: APARTMENT_SELECT,
    });
  }
}

module.exports = { PrismaApartmentRepository, APARTMENT_SELECT };
