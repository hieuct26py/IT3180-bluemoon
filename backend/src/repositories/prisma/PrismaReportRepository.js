const { PrismaService } = require('../../lib/prisma');
const { buildUtcDateRangeFilter } = require('../../lib/dateRange');
const { IReportRepository } = require('../interfaces/IReportRepository');

/**
 * Prisma implementation cho IReportRepository.
 */
class PrismaReportRepository extends IReportRepository {
  constructor(prismaClient = PrismaService.getInstance()) {
    super();
    this.prisma = prismaClient;
  }

  async findMonthlyReportData(billingPeriodId) {
    const billingPeriod = await this.prisma.billingPeriod.findUnique({
      where: { id: billingPeriodId },
      select: {
        id: true,
        code: true,
        name: true,
        year: true,
        month: true,
        dueDate: true,
        status: true,
      },
    });

    if (!billingPeriod) {
      return null;
    }

    const invoices = await this.prisma.invoice.findMany({
      where: { billingPeriodId },
      include: {
        household: {
          select: {
            id: true,
            householdCode: true,
            apartment: {
              select: {
                code: true,
                floor: true,
              },
            },
            headResident: {
              select: {
                fullName: true,
              },
            },
          },
        },
        items: {
          select: {
            feeTypeId: true,
            feeName: true,
            amount: true,
            feeType: {
              select: {
                code: true,
              },
            },
          },
        },
      },
      orderBy: [
        { household: { apartment: { floor: 'asc' } } },
        { household: { apartment: { code: 'asc' } } },
      ],
    });

    return { billingPeriod, invoices };
  }

  async findVoluntaryReportData({ feeTypeId, from, to } = {}) {
    const paymentWhere = {
      status: 'COMPLETED',
      invoiceId: null,
      feeTypeId: feeTypeId || { not: null },
    };

    const dateRange = buildUtcDateRangeFilter(from, to);
    if (dateRange) {
      paymentWhere.paymentDate = dateRange;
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
        },
      }),
      this.prisma.payment.findMany({
        where: paymentWhere,
        include: {
          household: {
            select: {
              id: true,
              householdCode: true,
              apartment: {
                select: {
                  code: true,
                  floor: true,
                },
              },
              headResident: {
                select: {
                  fullName: true,
                },
              },
            },
          },
        },
        orderBy: [{ paymentDate: 'asc' }],
      }),
    ]);

    return { feeTypes, payments };
  }

  async findUtilityReportData({ billingPeriodId, utilityType, status } = {}) {
    let billingPeriod = null;
    if (billingPeriodId) {
      billingPeriod = await this.prisma.billingPeriod.findUnique({
        where: { id: billingPeriodId },
        select: {
          id: true,
          code: true,
          name: true,
          year: true,
          month: true,
        },
      });
      if (!billingPeriod) {
        return null;
      }
    }

    const where = {
      ...(billingPeriodId ? { billingPeriodId } : {}),
      ...(utilityType ? { utilityType } : {}),
      ...(status ? { status } : {}),
    };

    const utilityBills = await this.prisma.utilityBill.findMany({
      where,
      include: {
        apartment: {
          select: {
            code: true,
            floor: true,
          },
        },
        billingPeriod: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
      },
      orderBy: [
        { billingPeriod: { year: 'desc' } },
        { billingPeriod: { month: 'desc' } },
        { apartment: { floor: 'asc' } },
        { apartment: { code: 'asc' } },
        { utilityType: 'asc' },
      ],
    });

    return { billingPeriod, utilityBills };
  }
}

module.exports = { PrismaReportRepository };
