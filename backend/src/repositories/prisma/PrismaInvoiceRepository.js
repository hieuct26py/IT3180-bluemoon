const { PrismaService } = require('../../lib/prisma');
const { DEFAULT_LIMIT, DEFAULT_PAGE } = require('../../lib/pagination');
const { IInvoiceRepository } = require('../interfaces/IInvoiceRepository');

const INVOICE_SUMMARY_INCLUDE = Object.freeze({
  billingPeriod: {
    select: {
      id: true,
      code: true,
      name: true,
      year: true,
      month: true,
      status: true,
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
          areaSqm: true,
          type: true,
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
  items: {
    include: {
      feeType: {
        select: {
          id: true,
          code: true,
          category: true,
          calculationMethod: true,
          unit: true,
        },
      },
    },
  },
  _count: {
    select: {
      payments: true,
    },
  },
});

const INVOICE_DETAIL_INCLUDE = Object.freeze({
  ...INVOICE_SUMMARY_INCLUDE,
  payments: {
    orderBy: [{ paymentDate: 'desc' }],
    include: {
      collectedBy: {
        select: {
          id: true,
          username: true,
          fullName: true,
        },
      },
    },
  },
});

/**
 * Prisma implementation cho IInvoiceRepository thao tác trên invoices và invoice_items.
 */
class PrismaInvoiceRepository extends IInvoiceRepository {
  constructor(prismaClient = PrismaService.getInstance()) {
    super();
    this.prisma = prismaClient;
  }

  async findMany({
    page = DEFAULT_PAGE,
    limit = DEFAULT_LIMIT,
    billingPeriodId,
    householdId,
    status,
    category,
    search,
  } = {}) {
    const where = {};

    if (billingPeriodId) {
      where.billingPeriodId = billingPeriodId;
    }
    if (householdId) {
      where.householdId = householdId;
    }
    if (status) {
      where.status = status;
    }
    if (category) {
      where.items = {
        some: {
          feeType: {
            category,
          },
        },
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
        include: INVOICE_SUMMARY_INCLUDE,
        orderBy: [{ createdAt: 'desc' }, { invoiceCode: 'asc' }],
        skip,
        take: limit,
      }),
      this.prisma.invoice.count({ where }),
    ]);

    return { items, total };
  }

  async findById(id) {
    return this.prisma.invoice.findUnique({
      where: { id },
      include: INVOICE_DETAIL_INCLUDE,
    });
  }

  async findExistingHouseholdIdsByPeriod(billingPeriodId) {
    const existing = await this.prisma.invoice.findMany({
      where: { billingPeriodId },
      select: { householdId: true },
    });
    return existing.map((row) => row.householdId);
  }

  async findActiveHouseholdsWithApartment() {
    return this.prisma.household.findMany({
      where: { status: 'ACTIVE' },
      include: {
        apartment: {
          select: {
            id: true,
            code: true,
            floor: true,
            areaSqm: true,
            type: true,
          },
        },
      },
      orderBy: [{ householdCode: 'asc' }],
    });
  }

  async createInvoicesWithItemsTransaction(invoicePayloads = []) {
    return this.prisma.$transaction(async (tx) => {
      const created = [];
      for (const payload of invoicePayloads) {
        const invoice = await tx.invoice.create({
          data: {
            invoiceCode: payload.invoiceCode,
            billingPeriodId: payload.billingPeriodId,
            householdId: payload.householdId,
            totalAmount: payload.totalAmount,
            paidAmount: 0,
            status: 'UNPAID',
            dueDate: payload.dueDate,
            items: {
              create: payload.items,
            },
          },
          include: INVOICE_SUMMARY_INCLUDE,
        });
        created.push(invoice);
      }
      return created;
    });
  }
}

module.exports = {
  PrismaInvoiceRepository,
  INVOICE_SUMMARY_INCLUDE,
  INVOICE_DETAIL_INCLUDE,
};
