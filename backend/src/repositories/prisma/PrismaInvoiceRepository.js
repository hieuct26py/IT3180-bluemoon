const { PrismaService } = require('../../lib/prisma');
const { DEFAULT_LIMIT, DEFAULT_PAGE } = require('../../lib/pagination');
const { AppError } = require('../../middlewares/errorHandler');
const { InvoiceStatusObserver } = require('../../events/observers/InvoiceStatusObserver');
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

  async findActiveHouseholdsWithVehicles() {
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
        vehicles: true,
      },
      orderBy: [{ householdCode: 'asc' }],
    });
  }

  async upsertInvoiceItemsByCategoryTransaction(billingPeriod, entries = [], category = 'PARKING') {
    return this.prisma.$transaction(async (tx) => {
      const updatedInvoices = [];

      for (const entry of entries) {
        const { household, items } = entry;
        const existingInvoice = await tx.invoice.findUnique({
          where: {
            billingPeriodId_householdId: {
              billingPeriodId: billingPeriod.id,
              householdId: household.id,
            },
          },
          include: {
            items: {
              include: {
                feeType: {
                  select: {
                    id: true,
                    category: true,
                  },
                },
              },
            },
          },
        });

        if (!existingInvoice) {
          if (!items || items.length === 0) {
            continue;
          }
          const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);
          const created = await tx.invoice.create({
            data: {
              invoiceCode: `INV-${billingPeriod.code}-${household.householdCode}`,
              billingPeriodId: billingPeriod.id,
              householdId: household.id,
              totalAmount,
              paidAmount: 0,
              status: 'UNPAID',
              dueDate: billingPeriod.dueDate,
              items: {
                create: items,
              },
            },
            include: INVOICE_SUMMARY_INCLUDE,
          });
          updatedInvoices.push(created);
          continue;
        }

        const otherItems = (existingInvoice.items || []).filter(
          (item) => item.feeType?.category !== category
        );
        const otherTotal = otherItems.reduce((sum, item) => sum + item.amount, 0);
        const newCategoryTotal = items.reduce((sum, item) => sum + item.amount, 0);
        const nextTotalAmount = otherTotal + newCategoryTotal;

        if (nextTotalAmount < existingInvoice.paidAmount) {
          throw new AppError(
            409,
            'INVOICE_TOTAL_BELOW_PAID',
            `Tổng hóa đơn của hộ '${household.householdCode}' sau khi tính lại nhỏ hơn số tiền đã thanh toán.`
          );
        }

        const oldCategoryItemIds = (existingInvoice.items || [])
          .filter((item) => item.feeType?.category === category)
          .map((item) => item.id);

        if (oldCategoryItemIds.length > 0) {
          await tx.invoiceItem.deleteMany({
            where: {
              id: { in: oldCategoryItemIds },
            },
          });
        }

        if (items.length > 0) {
          await tx.invoiceItem.createMany({
            data: items.map((item) => ({
              invoiceId: existingInvoice.id,
              ...item,
            })),
          });
        }

        const nextStatus = InvoiceStatusObserver.resolveStatus(
          nextTotalAmount,
          existingInvoice.paidAmount
        );

        const updated = await tx.invoice.update({
          where: { id: existingInvoice.id },
          data: {
            totalAmount: nextTotalAmount,
            status: nextStatus,
          },
          include: INVOICE_SUMMARY_INCLUDE,
        });
        updatedInvoices.push(updated);
      }

      return updatedInvoices;
    });
  }
}

module.exports = {
  PrismaInvoiceRepository,
  INVOICE_SUMMARY_INCLUDE,
  INVOICE_DETAIL_INCLUDE,
};
