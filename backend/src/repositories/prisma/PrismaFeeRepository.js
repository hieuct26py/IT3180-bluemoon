const { PrismaService } = require('../../lib/prisma');
const { DEFAULT_LIMIT, DEFAULT_PAGE } = require('../../lib/pagination');
const { IFeeRepository } = require('../interfaces/IFeeRepository');

/**
 * Prisma implementation cho IFeeRepository thao tác trên bảng fee_types.
 */
class PrismaFeeRepository extends IFeeRepository {
  constructor(prismaClient = PrismaService.getInstance()) {
    super();
    this.prisma = prismaClient;
  }

  async findMany({
    page = DEFAULT_PAGE,
    limit = DEFAULT_LIMIT,
    search,
    category,
    calculationMethod,
    isActive,
  } = {}) {
    const where = {};

    if (category) {
      where.category = category;
    }
    if (calculationMethod) {
      where.calculationMethod = calculationMethod;
    }
    if (isActive !== undefined) {
      where.isActive = isActive;
    }
    if (search && String(search).trim()) {
      const keyword = String(search).trim();
      where.OR = [
        { code: { contains: keyword, mode: 'insensitive' } },
        { name: { contains: keyword, mode: 'insensitive' } },
        { description: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.prisma.feeType.findMany({
        where,
        orderBy: [{ category: 'asc' }, { createdAt: 'asc' }],
        skip,
        take: limit,
      }),
      this.prisma.feeType.count({ where }),
    ]);

    return { items, total };
  }

  async findById(id) {
    return this.prisma.feeType.findUnique({
      where: { id },
    });
  }

  async findByCode(code) {
    return this.prisma.feeType.findUnique({
      where: { code },
    });
  }

  async findActiveByCategory(category) {
    return this.prisma.feeType.findMany({
      where: {
        category,
        isActive: true,
      },
      orderBy: [{ createdAt: 'asc' }],
    });
  }

  async findByIds(ids = []) {
    return this.prisma.feeType.findMany({
      where: {
        id: { in: ids },
      },
      orderBy: [{ createdAt: 'asc' }],
    });
  }

  async create(data) {
    return this.prisma.feeType.create({
      data,
    });
  }

  async update(id, data) {
    return this.prisma.feeType.update({
      where: { id },
      data,
    });
  }

  async softDelete(id) {
    return this.prisma.feeType.update({
      where: { id },
      data: { isActive: false },
    });
  }
}

module.exports = { PrismaFeeRepository };
