const { PrismaService } = require('../../lib/prisma');
const { DEFAULT_LIMIT, DEFAULT_PAGE } = require('../../lib/pagination');
const { IBillingPeriodRepository } = require('../interfaces/IBillingPeriodRepository');

const BILLING_PERIOD_INCLUDE = Object.freeze({
  _count: {
    select: {
      invoices: true,
      utilityBills: true,
    },
  },
});

/**
 * Prisma implementation cho IBillingPeriodRepository thao tác trên bảng billing_periods.
 */
class PrismaBillingPeriodRepository extends IBillingPeriodRepository {
  constructor(prismaClient = PrismaService.getInstance()) {
    super();
    this.prisma = prismaClient;
  }

  async findMany({ page = DEFAULT_PAGE, limit = DEFAULT_LIMIT, year, status, search } = {}) {
    const where = {};

    if (year !== undefined) {
      where.year = year;
    }
    if (status) {
      where.status = status;
    }
    if (search && String(search).trim()) {
      const keyword = String(search).trim();
      where.OR = [
        { code: { contains: keyword, mode: 'insensitive' } },
        { name: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.prisma.billingPeriod.findMany({
        where,
        include: BILLING_PERIOD_INCLUDE,
        orderBy: [{ year: 'desc' }, { month: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.billingPeriod.count({ where }),
    ]);

    return { items, total };
  }

  async findById(id) {
    return this.prisma.billingPeriod.findUnique({
      where: { id },
      include: BILLING_PERIOD_INCLUDE,
    });
  }

  async findByYearMonth(year, month) {
    return this.prisma.billingPeriod.findUnique({
      where: {
        year_month: { year, month },
      },
      include: BILLING_PERIOD_INCLUDE,
    });
  }

  async findByCode(code) {
    return this.prisma.billingPeriod.findUnique({
      where: { code },
      include: BILLING_PERIOD_INCLUDE,
    });
  }

  async create(data) {
    return this.prisma.billingPeriod.create({
      data,
      include: BILLING_PERIOD_INCLUDE,
    });
  }

  async updateStatus(id, status) {
    return this.prisma.billingPeriod.update({
      where: { id },
      data: { status },
      include: BILLING_PERIOD_INCLUDE,
    });
  }
}

module.exports = { PrismaBillingPeriodRepository, BILLING_PERIOD_INCLUDE };
