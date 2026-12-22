const { PrismaService } = require('../../lib/prisma');
const { DEFAULT_LIMIT, DEFAULT_PAGE } = require('../../lib/pagination');
const { IStatsRepository } = require('../interfaces/IStatsRepository');

/**
 * Prisma implementation cho IStatsRepository.
 * Tuân thủ 5 quy ước tài chính:
 * - Thực thu chỉ tính Payment.status = 'COMPLETED'
 * - Công nợ tính trên Invoice (totalAmount - paidAmount, status UNPAID/PARTIAL)
 * - Quỹ tự nguyện: FeeType.category = 'VOLUNTARY' & Payment (invoiceId = null, feeTypeId != null)
 */
class PrismaStatsRepository extends IStatsRepository {
  constructor(prismaClient = PrismaService.getInstance()) {
    super();
    this.prisma = prismaClient;
  }

  async getDashboardAggregates() {
    const [
      apartmentGroups,
      activeHouseholds,
      activeResidents,
      activeVehicles,
      invoiceAggregate,
      voluntaryPaymentAggregate,
      latestPeriod,
    ] = await Promise.all([
      this.prisma.apartment.groupBy({
        by: ['status'],
        _count: { id: true },
      }),
      this.prisma.household.count({ where: { status: 'ACTIVE' } }),
      this.prisma.resident.count({ where: { isActive: true } }),
      this.prisma.vehicle.count({ where: { isActive: true } }),
      this.prisma.invoice.aggregate({
        _sum: {
          totalAmount: true,
          paidAmount: true,
        },
      }),
      this.prisma.payment.aggregate({
        where: {
          status: 'COMPLETED',
          invoiceId: null,
          feeTypeId: { not: null },
        },
        _sum: {
          amount: true,
        },
      }),
      this.prisma.billingPeriod.findFirst({
        orderBy: [{ year: 'desc' }, { month: 'desc' }],
        select: {
          id: true,
          code: true,
          name: true,
          year: true,
          month: true,
          status: true,
          dueDate: true,
        },
      }),
    ]);

    let latestPeriodAggregate = {
      _sum: { totalAmount: 0, paidAmount: 0 },
    };
    if (latestPeriod) {
      latestPeriodAggregate = await this.prisma.invoice.aggregate({
        where: { billingPeriodId: latestPeriod.id },
        _sum: {
          totalAmount: true,
          paidAmount: true,
        },
      });
    }

    return {
      apartmentGroups,
      activeHouseholds,
      activeResidents,
      activeVehicles,
      invoiceAggregate,
      voluntaryPaymentAggregate,
      latestPeriod,
      latestPeriodAggregate,
    };
  }

  async getPeriodStats({ year } = {}) {
    return this.prisma.billingPeriod.findMany({
      where: year !== undefined ? { year } : {},
      orderBy: [{ year: 'asc' }, { month: 'asc' }],
      select: {
        id: true,
        code: true,
        name: true,
        year: true,
        month: true,
        status: true,
        dueDate: true,
        invoices: {
          select: {
            totalAmount: true,
            paidAmount: true,
            status: true,
          },
        },
      },
    });
  }

  async getVoluntaryStats({ from, to, feeTypeId } = {}) {
    const paymentWhere = {
      status: 'COMPLETED',
      invoiceId: null,
      feeTypeId: feeTypeId || { not: null },
    };

    if (from || to) {
      paymentWhere.paymentDate = {
        ...(from ? { gte: from } : {}),
        ...(to ? { lte: to } : {}),
      };
    }

    const [feeTypes, payments] = await Promise.all([
      this.prisma.feeType.findMany({
        where: {
          category: 'VOLUNTARY',
          ...(feeTypeId ? { id: feeTypeId } : {}),
        },
        orderBy: [{ createdAt: 'asc' }],
        select: {
          id: true,
          code: true,
          name: true,
          isActive: true,
          description: true,
        },
      }),
      this.prisma.payment.findMany({
        where: paymentWhere,
        select: {
          feeTypeId: true,
          householdId: true,
          amount: true,
        },
      }),
    ]);

    return { feeTypes, payments };
  }

  async findDebtors({
    page = DEFAULT_PAGE,
    limit = DEFAULT_LIMIT,
    billingPeriodId,
    floor,
    status,
    search,
  } = {}) {
    const where = {
      status: status || { in: ['UNPAID', 'PARTIAL'] },
    };

    if (billingPeriodId) {
      where.billingPeriodId = billingPeriodId;
    }
    if (floor !== undefined) {
      where.household = {
        ...(where.household || {}),
        apartment: { floor },
      };
    }
    if (search && String(search).trim()) {
      const keyword = String(search).trim();
      where.OR = [
        { invoiceCode: { contains: keyword, mode: 'insensitive' } },
        { household: { householdCode: { contains: keyword, mode: 'insensitive' } } },
        { household: { apartment: { code: { contains: keyword, mode: 'insensitive' } } } },
        { household: { headResident: { fullName: { contains: keyword, mode: 'insensitive' } } } },
      ];
    }

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.prisma.invoice.findMany({
        where,
        include: {
          billingPeriod: {
            select: {
              id: true,
              code: true,
              name: true,
              year: true,
              month: true,
              dueDate: true,
            },
          },
          household: {
            select: {
              id: true,
              householdCode: true,
              apartment: {
                select: {
                  id: true,
                  code: true,
                  floor: true,
                },
              },
              headResident: {
                select: {
                  id: true,
                  fullName: true,
                  phone: true,
                },
              },
            },
          },
        },
        orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.invoice.count({ where }),
    ]);

    return { items, total };
  }
}

module.exports = { PrismaStatsRepository };
