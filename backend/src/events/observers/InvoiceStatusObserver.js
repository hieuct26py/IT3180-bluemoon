const { prisma } = require('../../lib/prisma');
const { DOMAIN_EVENTS } = require('../eventTypes');
const { AppError } = require('../../middlewares/errorHandler');

/**
 * Observer lắng nghe PAYMENT_RECORDED và PAYMENT_VOIDED từ DomainEventBus
 * để tự động đồng bộ paidAmount và trạng thái hóa đơn (UNPAID <-> PARTIAL <-> PAID).
 */
class InvoiceStatusObserver {
  constructor(prismaClient = prisma) {
    this.prisma = prismaClient;
  }

  supports(eventType) {
    return (
      eventType === DOMAIN_EVENTS.PAYMENT_RECORDED || eventType === DOMAIN_EVENTS.PAYMENT_VOIDED
    );
  }

  static resolveStatus(totalAmount, paidAmount) {
    if (paidAmount <= 0) {
      return 'UNPAID';
    }
    if (paidAmount >= totalAmount) {
      return 'PAID';
    }
    return 'PARTIAL';
  }

  async handle(event) {
    if (!event || !this.supports(event.type)) {
      return null;
    }

    const payload = event.payload || {};
    const invoiceId = payload.invoiceId ?? (event.entityType === 'Invoice' ? event.entityId : null);

    // Khoản đóng góp quỹ tự nguyện (XOR: feeTypeId != null, invoiceId == null) không gắn hóa đơn
    if (!invoiceId) {
      return null;
    }

    const paymentAmount = Math.round(Number(payload.amount ?? 0));
    if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
      throw new AppError(400, 'INVALID_PAYMENT_AMOUNT', 'Số tiền giao dịch không hợp lệ');
    }

    const db = payload.tx || this.prisma;
    const invoice = await db.invoice.findUnique({
      where: { id: invoiceId },
      select: {
        id: true,
        billingPeriodId: true,
        totalAmount: true,
        paidAmount: true,
        status: true,
        household: {
          select: {
            apartmentId: true,
          },
        },
      },
    });

    if (!invoice) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy hóa đơn để cập nhật trạng thái.');
    }

    let nextPaidAmount;
    if (event.type === DOMAIN_EVENTS.PAYMENT_RECORDED) {
      nextPaidAmount = invoice.paidAmount + paymentAmount;
      if (nextPaidAmount > invoice.totalAmount) {
        throw new AppError(
          409,
          'OVERPAYMENT',
          'Số tiền thanh toán vượt quá công nợ còn lại của hóa đơn.'
        );
      }
    } else {
      nextPaidAmount = Math.max(0, invoice.paidAmount - paymentAmount);
    }

    const nextStatus = InvoiceStatusObserver.resolveStatus(invoice.totalAmount, nextPaidAmount);

    const updatedInvoice = await db.invoice.update({
      where: { id: invoice.id },
      data: {
        paidAmount: nextPaidAmount,
        status: nextStatus,
      },
    });

    const apartmentId = invoice.household?.apartmentId;
    if (
      db.utilityBill &&
      typeof db.utilityBill.updateMany === 'function' &&
      invoice.billingPeriodId &&
      apartmentId
    ) {
      if (nextStatus === 'PAID') {
        await db.utilityBill.updateMany({
          where: {
            billingPeriodId: invoice.billingPeriodId,
            apartmentId,
            status: 'BILLED',
          },
          data: { status: 'PAID' },
        });
      } else if (invoice.status === 'PAID' && nextStatus !== 'PAID') {
        await db.utilityBill.updateMany({
          where: {
            billingPeriodId: invoice.billingPeriodId,
            apartmentId,
            status: 'PAID',
          },
          data: { status: 'BILLED' },
        });
      }
    }

    return updatedInvoice;
  }
}

module.exports = { InvoiceStatusObserver };
