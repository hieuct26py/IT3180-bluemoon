const crypto = require('crypto');
const { AppError } = require('../middlewares/errorHandler');
const {
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_LIMIT,
  buildPaginationMeta,
} = require('../lib/pagination');
const { DomainEventBus } = require('../events/DomainEventBus');
const { DOMAIN_EVENTS } = require('../events/eventTypes');
const { PrismaPaymentRepository } = require('../repositories/prisma/PrismaPaymentRepository');
const { PrismaInvoiceRepository } = require('../repositories/prisma/PrismaInvoiceRepository');
const { PrismaFeeRepository } = require('../repositories/prisma/PrismaFeeRepository');
const { PrismaHouseholdRepository } = require('../repositories/prisma/PrismaHouseholdRepository');
const { createDefaultFeeCalculator } = require('../patterns/strategies/fee');

function generateReceiptCode(date = new Date()) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `PT-${year}${month}-${suffix}`;
}

function attachNonEnumerableTx(payload, tx) {
  if (tx) {
    Object.defineProperty(payload, 'tx', {
      value: tx,
      enumerable: false,
      configurable: true,
    });
  }
  return payload;
}

/**
 * Nghiệp vụ Thu phí, Xuất biên lai, Lịch sử nộp phí và Hủy phiếu thu (FR-15, FR-16).
 */
class PaymentService {
  constructor({
    paymentRepository = new PrismaPaymentRepository(),
    invoiceRepository = new PrismaInvoiceRepository(),
    feeRepository = new PrismaFeeRepository(),
    householdRepository = new PrismaHouseholdRepository(),
    feeCalculator = createDefaultFeeCalculator(),
    eventBus = DomainEventBus.getInstance(),
  } = {}) {
    this.paymentRepository = paymentRepository;
    this.invoiceRepository = invoiceRepository;
    this.feeRepository = feeRepository;
    this.householdRepository = householdRepository;
    this.feeCalculator = feeCalculator;
    this.eventBus = eventBus;
  }

  async listPayments(filters = {}) {
    const safePage = Math.max(1, Number(filters.page) || DEFAULT_PAGE);
    const safeLimit = Math.min(Math.max(1, Number(filters.limit) || DEFAULT_LIMIT), MAX_LIMIT);
    const normalizedSearch =
      filters.search && String(filters.search).trim() ? String(filters.search).trim() : undefined;

    const { items, total } = await this.paymentRepository.findMany({
      ...filters,
      search: normalizedSearch,
      page: safePage,
      limit: safeLimit,
    });

    return {
      items,
      meta: buildPaginationMeta(total, safePage, safeLimit),
    };
  }

  async getPaymentReceipt(id) {
    const payment = await this.paymentRepository.findById(id);
    if (!payment) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy phiếu thu yêu cầu.');
    }

    return {
      receipt: {
        id: payment.id,
        receiptCode: payment.receiptCode,
        paymentDate: payment.paymentDate,
        status: payment.status,
        method: payment.method,
        amount: payment.amount,
        payerName: payment.payerName,
        voidReason: payment.voidReason ?? null,
        voidedAt: payment.voidedAt ?? null,
        household: payment.household ?? null,
        invoice: payment.invoice ?? null,
        feeType: payment.feeType ?? null,
        collectedBy: payment.collectedBy ?? null,
      },
    };
  }

  async getHouseholdPaymentHistory(householdId, filters = {}) {
    const household = await this.householdRepository.findById(householdId);
    if (!household) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy hộ khẩu yêu cầu.');
    }

    const safePage = Math.max(1, Number(filters.page) || DEFAULT_PAGE);
    const safeLimit = Math.min(Math.max(1, Number(filters.limit) || DEFAULT_LIMIT), MAX_LIMIT);

    const { items, total } = await this.paymentRepository.findByHouseholdId(householdId, {
      status: filters.status,
      page: safePage,
      limit: safeLimit,
    });

    return {
      household,
      items,
      meta: buildPaginationMeta(total, safePage, safeLimit),
    };
  }

  async createPayment(payload, idempotencyKey, actorUserId) {
    const effectiveKey = String(idempotencyKey || payload.idempotencyKey || '').trim();
    if (!effectiveKey) {
      throw new AppError(
        400,
        'MISSING_IDEMPOTENCY_KEY',
        'Thiếu khóa chống trùng lặp Idempotency-Key.'
      );
    }

    const hasInvoice = Boolean(payload.invoiceId);
    const hasFeeType = Boolean(payload.feeTypeId);
    if (hasInvoice === hasFeeType) {
      throw new AppError(
        400,
        'INVALID_PAYMENT_TARGET',
        'Phiếu thu phải gắn đúng một đối tượng: hóa đơn tháng (invoiceId) hoặc quỹ tự nguyện (feeTypeId).'
      );
    }

    const existingPayment = await this.paymentRepository.findByIdempotencyKey(effectiveKey);
    if (existingPayment) {
      const sameTarget =
        existingPayment.householdId === payload.householdId &&
        existingPayment.amount === payload.amount &&
        (existingPayment.invoiceId ?? null) === (payload.invoiceId ?? null) &&
        (existingPayment.feeTypeId ?? null) === (payload.feeTypeId ?? null);

      if (!sameTarget) {
        throw new AppError(
          409,
          'IDEMPOTENCY_KEY_CONFLICT',
          'Idempotency-Key đã được sử dụng cho một giao dịch khác.'
        );
      }

      return {
        payment: existingPayment,
        idempotentReplay: true,
      };
    }

    const payment = await this.paymentRepository.runInTransaction(async (tx) => {
      const household = await this.householdRepository.findById(payload.householdId);
      if (!household) {
        throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy hộ khẩu yêu cầu.');
      }

      let amount = payload.amount;

      if (payload.invoiceId) {
        const invoice = tx?.invoice?.findUnique
          ? await tx.invoice.findUnique({ where: { id: payload.invoiceId } })
          : await this.invoiceRepository.findById(payload.invoiceId);

        if (!invoice) {
          throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy hóa đơn yêu cầu.');
        }

        if (invoice.householdId !== payload.householdId) {
          throw new AppError(
            400,
            'INVOICE_HOUSEHOLD_MISMATCH',
            'Hóa đơn không thuộc hộ khẩu đã chọn.'
          );
        }

        const remaining = invoice.totalAmount - invoice.paidAmount;
        if (remaining <= 0 || invoice.status === 'PAID') {
          throw new AppError(409, 'INVOICE_ALREADY_PAID', 'Hóa đơn này đã được thanh toán đủ.');
        }

        if (amount > remaining) {
          throw new AppError(
            409,
            'OVERPAYMENT',
            'Số tiền thu vượt quá công nợ còn lại của hóa đơn.'
          );
        }
      } else {
        const feeType = await this.feeRepository.findById(payload.feeTypeId);
        if (!feeType) {
          throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy quỹ đóng góp tự nguyện.');
        }

        if (feeType.category !== 'VOLUNTARY') {
          throw new AppError(
            400,
            'INVALID_VOLUNTARY_FEE',
            'Chỉ hỗ trợ thu trực tiếp không qua hóa đơn đối với quỹ tự nguyện.'
          );
        }

        if (!feeType.isActive) {
          throw new AppError(
            409,
            'INACTIVE_FEE_TYPE',
            'Đợt đóng góp quỹ tự nguyện này đã ngừng hoạt động.'
          );
        }

        amount = this.feeCalculator.calculateByMethod('VOLUNTARY', { amount });
      }

      const paymentDate = payload.paymentDate ?? new Date();
      const created = await this.paymentRepository.createPayment(
        {
          receiptCode: generateReceiptCode(paymentDate),
          idempotencyKey: effectiveKey,
          householdId: payload.householdId,
          invoiceId: payload.invoiceId ?? null,
          feeTypeId: payload.feeTypeId ?? null,
          payerName: String(payload.payerName).trim(),
          amount,
          method: payload.method || 'CASH',
          paymentDate,
          status: 'COMPLETED',
          collectedById: actorUserId,
        },
        tx
      );

      const eventPayload = attachNonEnumerableTx(
        {
          receiptCode: created.receiptCode,
          householdId: created.householdId,
          invoiceId: created.invoiceId,
          feeTypeId: created.feeTypeId,
          amount: created.amount,
          method: created.method,
          payerName: created.payerName,
        },
        tx
      );

      await this.eventBus.publish(DOMAIN_EVENTS.PAYMENT_RECORDED, 'Payment', eventPayload, {
        entityId: created.id,
        actorUserId,
      });

      if (created.invoiceId && typeof this.paymentRepository.findById === 'function') {
        const refreshed = await this.paymentRepository.findById(created.id, tx);
        if (refreshed) {
          return refreshed;
        }
      }

      return created;
    });

    return {
      payment,
      idempotentReplay: false,
    };
  }

  async voidPayment(id, voidReason, actorUserId) {
    const existing = await this.paymentRepository.findById(id);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy phiếu thu yêu cầu.');
    }

    if (existing.status === 'VOIDED') {
      throw new AppError(409, 'PAYMENT_ALREADY_VOIDED', 'Phiếu thu này đã được hủy trước đó.');
    }

    const normalizedReason = String(voidReason || '').trim();
    if (!normalizedReason) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Lý do hủy phiếu thu là bắt buộc.');
    }

    const voidedPayment = await this.paymentRepository.runInTransaction(async (tx) => {
      const updated = await this.paymentRepository.voidPayment(
        id,
        normalizedReason,
        new Date(),
        tx
      );

      const eventPayload = attachNonEnumerableTx(
        {
          receiptCode: updated.receiptCode,
          householdId: updated.householdId,
          invoiceId: updated.invoiceId,
          feeTypeId: updated.feeTypeId,
          amount: updated.amount,
          voidReason: normalizedReason,
        },
        tx
      );

      await this.eventBus.publish(DOMAIN_EVENTS.PAYMENT_VOIDED, 'Payment', eventPayload, {
        entityId: updated.id,
        actorUserId,
      });

      if (updated.invoiceId && typeof this.paymentRepository.findById === 'function') {
        const refreshed = await this.paymentRepository.findById(updated.id, tx);
        if (refreshed) {
          return refreshed;
        }
      }

      return updated;
    });

    return { payment: voidedPayment };
  }
}

module.exports = { PaymentService, generateReceiptCode };
