const { PrismaService } = require('../../lib/prisma');
const { InvoiceStatusObserver } = require('../../events/observers/InvoiceStatusObserver');
const { AppError } = require('../../middlewares/errorHandler');
const { IUtilityBillRepository } = require('../interfaces/IUtilityBillRepository');
const { INVOICE_SUMMARY_INCLUDE } = require('./PrismaInvoiceRepository');
const { UTILITY_FEE_CODES } = require('../../patterns/strategies/fee/UtilityImportFeeStrategy');

/**
 * Prisma implementation cho IUtilityBillRepository thao tác trên utility_bills
 * và gộp khoản thu hộ (InvoiceItem snapshot) vào hóa đơn hộ khẩu trong transaction.
 */
class PrismaUtilityBillRepository extends IUtilityBillRepository {
  constructor(prismaClient = PrismaService.getInstance()) {
    super();
    this.prisma = prismaClient;
  }

  async findApartmentsByCodes(codes = []) {
    if (!codes || codes.length === 0) {
      return [];
    }

    return this.prisma.apartment.findMany({
      where: {
        code: { in: codes },
      },
      include: {
        households: {
          where: { status: 'ACTIVE' },
          orderBy: [{ createdAt: 'asc' }],
          take: 1,
        },
      },
    });
  }

  async findByPeriod(billingPeriodId) {
    return this.prisma.utilityBill.findMany({
      where: { billingPeriodId },
      include: {
        apartment: {
          select: {
            id: true,
            code: true,
            floor: true,
            areaSqm: true,
          },
        },
      },
      orderBy: [{ apartmentId: 'asc' }, { utilityType: 'asc' }],
    });
  }

  async findExistingKeysByPeriod(billingPeriodId) {
    const existing = await this.prisma.utilityBill.findMany({
      where: { billingPeriodId },
      select: {
        apartmentId: true,
        utilityType: true,
      },
    });

    return existing.map((row) => `${row.apartmentId}:${row.utilityType}`);
  }

  async commitUtilityBillsTransaction(billingPeriod, records = [], feeTypesByCode = {}) {
    return this.prisma.$transaction(async (tx) => {
      const createdBills = [];
      const affectedInvoicesMap = new Map();

      for (const record of records) {
        const feeCode = UTILITY_FEE_CODES[record.utilityType];
        const feeType = feeTypesByCode[feeCode];
        const hasActiveHousehold = Boolean(record.household);

        const utilityBill = await tx.utilityBill.create({
          data: {
            billingPeriodId: billingPeriod.id,
            apartmentId: record.apartmentId,
            utilityType: record.utilityType,
            oldIndex: record.oldIndex ?? null,
            newIndex: record.newIndex ?? null,
            amount: record.amount,
            status: hasActiveHousehold && feeType ? 'BILLED' : 'IMPORTED',
          },
        });
        createdBills.push(utilityBill);

        if (!hasActiveHousehold || !feeType) {
          continue;
        }

        let invoice = await tx.invoice.findUnique({
          where: {
            billingPeriodId_householdId: {
              billingPeriodId: billingPeriod.id,
              householdId: record.household.id,
            },
          },
        });

        const usageQty =
          record.oldIndex !== null &&
          record.oldIndex !== undefined &&
          record.newIndex !== null &&
          record.newIndex !== undefined
            ? Number((record.newIndex - record.oldIndex).toFixed(2))
            : 1;

        const note =
          record.oldIndex !== null &&
          record.oldIndex !== undefined &&
          record.newIndex !== null &&
          record.newIndex !== undefined
            ? `Chỉ số: ${record.oldIndex} -> ${record.newIndex} (${usageQty})`
            : `Thu hộ ${record.utilityType}`;

        const itemData = {
          feeTypeId: feeType.id,
          feeName: feeType.name,
          quantity: usageQty > 0 ? usageQty : 1,
          unitPrice: record.amount,
          amount: record.amount,
          note,
        };

        if (!invoice) {
          invoice = await tx.invoice.create({
            data: {
              invoiceCode: `INV-${billingPeriod.code}-${record.household.householdCode}`,
              billingPeriodId: billingPeriod.id,
              householdId: record.household.id,
              totalAmount: record.amount,
              paidAmount: 0,
              status: record.amount === 0 ? 'PAID' : 'UNPAID',
              dueDate: billingPeriod.dueDate,
              items: {
                create: [itemData],
              },
            },
            include: INVOICE_SUMMARY_INCLUDE,
          });
        } else {
          await tx.invoiceItem.create({
            data: {
              invoiceId: invoice.id,
              ...itemData,
            },
          });

          const nextTotalAmount = invoice.totalAmount + record.amount;
          if (nextTotalAmount < invoice.paidAmount) {
            throw new AppError(
              409,
              'INVOICE_TOTAL_BELOW_PAID',
              `Tổng hóa đơn hộ '${record.household.householdCode}' không hợp lệ sau khi gộp cước thu hộ.`
            );
          }

          const nextStatus = InvoiceStatusObserver.resolveStatus(
            nextTotalAmount,
            invoice.paidAmount
          );
          invoice = await tx.invoice.update({
            where: { id: invoice.id },
            data: {
              totalAmount: nextTotalAmount,
              status: nextStatus,
            },
            include: INVOICE_SUMMARY_INCLUDE,
          });
        }

        if (
          invoice.status === 'PAID' &&
          utilityBill.status === 'BILLED' &&
          typeof tx.utilityBill?.update === 'function'
        ) {
          const syncedBill = await tx.utilityBill.update({
            where: { id: utilityBill.id },
            data: { status: 'PAID' },
          });
          createdBills[createdBills.length - 1] = syncedBill;
        }

        affectedInvoicesMap.set(invoice.id, invoice);
      }

      return {
        utilityBills: createdBills,
        invoices: Array.from(affectedInvoicesMap.values()),
      };
    });
  }
}

module.exports = { PrismaUtilityBillRepository };
