const { PrismaService } = require('../../lib/prisma');
const { DEFAULT_LIMIT, DEFAULT_PAGE } = require('../../lib/pagination');
const { IPaymentRepository } = require('../interfaces/IPaymentRepository');

const PAYMENT_DETAIL_INCLUDE = Object.freeze({
  household: {
    select: {
      id: true,
      householdCode: true,
      apartment: {
        select: {
          id: true,
          code: true,
          floor: true,
          areaSqm: true,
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
  invoice: {
    select: {
      id: true,
      invoiceCode: true,
      totalAmount: true,
      paidAmount: true,
      status: true,
      billingPeriod: {
        select: {
          id: true,
          code: true,
          name: true,
        },
      },
    },
  },
  feeType: {
    select: {
      id: true,
      code: true,
      name: true,
      category: true,
    },
  },
  collectedBy: {
    select: {
      id: true,
      username: true,
      fullName: true,
      role: true,
    },
  },
});

/**
 * Prisma implementation cho IPaymentRepository thao tác trên bảng payments.
 */
class PrismaPaymentRepository extends IPaymentRepository {
  constructor(prismaClient = PrismaService.getInstance()) {
    super();
    this.prisma = prismaClient;
  }

  _buildWhere({ householdId, invoiceId, feeTypeId, status, method, search } = {}) {
    const where = {};

    if (householdId) {
      where.householdId = householdId;
    }
    if (invoiceId) {
      where.invoiceId = invoiceId;
    }
    if (feeTypeId) {
      where.feeTypeId = feeTypeId;
    }
    if (status) {
      where.status = status;
    }
    if (method) {
      where.method = method;
    }
    if (search && String(search).trim()) {
      const keyword = String(search).trim();
      where.OR = [
        { receiptCode: { contains: keyword, mode: 'insensitive' } },
        { payerName: { contains: keyword, mode: 'insensitive' } },
        { household: { householdCode: { contains: keyword, mode: 'insensitive' } } },
        { household: { apartment: { code: { contains: keyword, mode: 'insensitive' } } } },
      ];
    }

    return where;
  }

  async findMany({ page = DEFAULT_PAGE, limit = DEFAULT_LIMIT, ...filters } = {}) {
    const where = this._buildWhere(filters);
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        include: PAYMENT_DETAIL_INCLUDE,
        orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.payment.count({ where }),
    ]);

    return { items, total };
  }

  async findById(id, txClient = this.prisma) {
    return txClient.payment.findUnique({
      where: { id },
      include: PAYMENT_DETAIL_INCLUDE,
    });
  }

  async findByIdempotencyKey(idempotencyKey) {
    return this.prisma.payment.findUnique({
      where: { idempotencyKey },
      include: PAYMENT_DETAIL_INCLUDE,
    });
  }

  async findByHouseholdId(
    householdId,
    { page = DEFAULT_PAGE, limit = DEFAULT_LIMIT, status } = {}
  ) {
    return this.findMany({ householdId, status, page, limit });
  }

  async createPayment(data, txClient = this.prisma) {
    return txClient.payment.create({
      data,
      include: PAYMENT_DETAIL_INCLUDE,
    });
  }

  async voidPayment(id, voidReason, voidedAt = new Date(), txClient = this.prisma) {
    return txClient.payment.update({
      where: { id },
      data: {
        status: 'VOIDED',
        voidReason,
        voidedAt,
      },
      include: PAYMENT_DETAIL_INCLUDE,
    });
  }

  async runInTransaction(callback) {
    return this.prisma.$transaction(async (tx) => callback(tx));
  }
}

module.exports = { PrismaPaymentRepository, PAYMENT_DETAIL_INCLUDE };
