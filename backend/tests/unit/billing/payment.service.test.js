const { PaymentService } = require('../../../src/services/payment.service');
const { DOMAIN_EVENTS } = require('../../../src/events/eventTypes');

describe('PaymentService', () => {
  const householdId = '11111111-1111-4111-8111-111111111111';
  const invoiceId = '22222222-2222-4222-8222-222222222222';
  const feeTypeId = '33333333-3333-4333-8333-333333333333';
  const paymentId = '44444444-4444-4444-8444-444444444444';

  function createMockDeps() {
    const mockTx = {
      invoice: {
        findUnique: jest.fn(),
      },
    };

    return {
      mockTx,
      paymentRepository: {
        findMany: jest.fn(),
        findById: jest.fn(),
        findByIdempotencyKey: jest.fn(),
        findByHouseholdId: jest.fn(),
        createPayment: jest.fn(),
        voidPayment: jest.fn(),
        runInTransaction: jest.fn(async (cb) => cb(mockTx)),
      },
      invoiceRepository: {
        findById: jest.fn(),
      },
      feeRepository: {
        findById: jest.fn(),
      },
      householdRepository: {
        findById: jest.fn(),
      },
      eventBus: {
        publish: jest.fn().mockResolvedValue({}),
      },
    };
  }

  test('createPayment enforces Idempotency-Key presence, replay, and conflict detection', async () => {
    const deps = createMockDeps();
    const service = new PaymentService(deps);

    await expect(
      service.createPayment(
        { householdId, invoiceId, payerName: 'An', amount: 100000 },
        '',
        'acc-1'
      )
    ).rejects.toMatchObject({ statusCode: 400, code: 'MISSING_IDEMPOTENCY_KEY' });

    const existingPayment = {
      id: paymentId,
      receiptCode: 'PT-202612-ABCDEF',
      idempotencyKey: 'idem-1',
      householdId,
      invoiceId,
      feeTypeId: null,
      amount: 400000,
      status: 'COMPLETED',
    };
    deps.paymentRepository.findByIdempotencyKey.mockResolvedValueOnce(existingPayment);

    const replay = await service.createPayment(
      { householdId, invoiceId, payerName: 'An', amount: 400000 },
      'idem-1',
      'acc-1'
    );
    expect(replay).toEqual({ payment: existingPayment, idempotentReplay: true });
    expect(deps.paymentRepository.runInTransaction).not.toHaveBeenCalled();

    deps.paymentRepository.findByIdempotencyKey.mockResolvedValueOnce(existingPayment);
    await expect(
      service.createPayment(
        { householdId, invoiceId, payerName: 'An', amount: 500000 },
        'idem-1',
        'acc-1'
      )
    ).rejects.toMatchObject({ statusCode: 409, code: 'IDEMPOTENCY_KEY_CONFLICT' });
  });

  test('createPayment records invoice payment inside transaction and publishes non-enumerable tx', async () => {
    const deps = createMockDeps();
    const service = new PaymentService(deps);

    deps.paymentRepository.findByIdempotencyKey.mockResolvedValueOnce(null);
    deps.householdRepository.findById.mockResolvedValueOnce({
      id: householdId,
      householdCode: 'HK-601',
    });
    deps.mockTx.invoice.findUnique.mockResolvedValueOnce({
      id: invoiceId,
      householdId,
      totalAmount: 906000,
      paidAmount: 0,
      status: 'UNPAID',
    });
    deps.paymentRepository.createPayment.mockImplementationOnce(async (data) => ({
      id: paymentId,
      ...data,
    }));

    const result = await service.createPayment(
      { householdId, invoiceId, payerName: 'Nguyễn Văn An', amount: 400000, method: 'CASH' },
      'idem-2',
      'acc-1'
    );

    expect(result.idempotentReplay).toBe(false);
    expect(result.payment.receiptCode).toMatch(/^PT-\d{6}-[A-F0-9]{6}$/);
    expect(deps.eventBus.publish).toHaveBeenCalledWith(
      DOMAIN_EVENTS.PAYMENT_RECORDED,
      'Payment',
      expect.objectContaining({
        invoiceId,
        amount: 400000,
        method: 'CASH',
      }),
      { entityId: paymentId, actorUserId: 'acc-1' }
    );

    // Ensure tx is non-enumerable so AuditLogObserver JSON serialization stays clean
    const publishedPayload = deps.eventBus.publish.mock.calls[0][2];
    expect(publishedPayload.tx).toBe(deps.mockTx);
    expect(Object.keys(publishedPayload)).not.toContain('tx');
  });

  test('createPayment rejects overpayment, household mismatch, and supports VOLUNTARY fee payments', async () => {
    const deps = createMockDeps();
    const service = new PaymentService(deps);

    deps.paymentRepository.findByIdempotencyKey.mockResolvedValue(null);
    deps.householdRepository.findById.mockResolvedValue({ id: householdId });

    // Overpayment guard
    deps.mockTx.invoice.findUnique.mockResolvedValueOnce({
      id: invoiceId,
      householdId,
      totalAmount: 500000,
      paidAmount: 300000,
      status: 'PARTIAL',
    });
    await expect(
      service.createPayment(
        { householdId, invoiceId, payerName: 'An', amount: 250000 },
        'idem-3',
        'acc-1'
      )
    ).rejects.toMatchObject({ statusCode: 409, code: 'OVERPAYMENT' });

    // Household mismatch guard
    deps.mockTx.invoice.findUnique.mockResolvedValueOnce({
      id: invoiceId,
      householdId: '99999999-9999-4999-8999-999999999999',
      totalAmount: 500000,
      paidAmount: 0,
      status: 'UNPAID',
    });
    await expect(
      service.createPayment(
        { householdId, invoiceId, payerName: 'An', amount: 100000 },
        'idem-4',
        'acc-1'
      )
    ).rejects.toMatchObject({ statusCode: 400, code: 'INVOICE_HOUSEHOLD_MISMATCH' });

    // Voluntary payment
    deps.feeRepository.findById.mockResolvedValueOnce({
      id: feeTypeId,
      code: 'QUY_NGHEO',
      category: 'VOLUNTARY',
      isActive: true,
    });
    deps.paymentRepository.createPayment.mockImplementationOnce(async (data) => ({
      id: paymentId,
      ...data,
    }));

    const volResult = await service.createPayment(
      { householdId, feeTypeId, payerName: 'An', amount: 200000, method: 'BANK_TRANSFER' },
      'idem-5',
      'acc-1'
    );
    expect(volResult.payment.feeTypeId).toBe(feeTypeId);
    expect(volResult.payment.invoiceId).toBeNull();
  });

  test('getPaymentReceipt, getHouseholdPaymentHistory, and voidPayment work and guard invalid states', async () => {
    const deps = createMockDeps();
    const service = new PaymentService(deps);

    deps.paymentRepository.findById.mockResolvedValueOnce(null);
    await expect(service.getPaymentReceipt(paymentId)).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    });

    deps.paymentRepository.findById.mockResolvedValueOnce({
      id: paymentId,
      receiptCode: 'PT-202612-123456',
      paymentDate: new Date('2026-12-20'),
      status: 'COMPLETED',
      method: 'CASH',
      amount: 400000,
      payerName: 'Nguyễn Văn An',
    });
    const receiptRes = await service.getPaymentReceipt(paymentId);
    expect(receiptRes.receipt.receiptCode).toBe('PT-202612-123456');

    deps.householdRepository.findById.mockResolvedValueOnce({
      id: householdId,
      householdCode: 'HK-601',
    });
    deps.paymentRepository.findByHouseholdId.mockResolvedValueOnce({
      items: [{ id: paymentId, amount: 400000 }],
      total: 1,
    });
    const historyRes = await service.getHouseholdPaymentHistory(householdId, {
      page: 1,
      limit: 10,
    });
    expect(historyRes.meta.total).toBe(1);

    // Void payment already voided -> 409
    deps.paymentRepository.findById.mockResolvedValueOnce({
      id: paymentId,
      status: 'VOIDED',
    });
    await expect(service.voidPayment(paymentId, 'Lý do', 'acc-1')).rejects.toMatchObject({
      statusCode: 409,
      code: 'PAYMENT_ALREADY_VOIDED',
    });

    // Void COMPLETED payment -> updates + emits PAYMENT_VOIDED
    deps.paymentRepository.findById.mockResolvedValueOnce({
      id: paymentId,
      receiptCode: 'PT-202612-123456',
      householdId,
      invoiceId,
      feeTypeId: null,
      amount: 400000,
      status: 'COMPLETED',
    });
    deps.paymentRepository.voidPayment.mockResolvedValueOnce({
      id: paymentId,
      receiptCode: 'PT-202612-123456',
      householdId,
      invoiceId,
      feeTypeId: null,
      amount: 400000,
      status: 'VOIDED',
      voidReason: 'Nhập sai số tiền',
    });

    const voidRes = await service.voidPayment(paymentId, 'Nhập sai số tiền', 'acc-1');
    expect(voidRes.payment.status).toBe('VOIDED');
    expect(deps.eventBus.publish).toHaveBeenCalledWith(
      DOMAIN_EVENTS.PAYMENT_VOIDED,
      'Payment',
      expect.objectContaining({
        invoiceId,
        amount: 400000,
        voidReason: 'Nhập sai số tiền',
      }),
      { entityId: paymentId, actorUserId: 'acc-1' }
    );
  });

  test('createPayment and voidPayment refetch payment inside tx to return updated invoice paidAmount and status', async () => {
    const deps = createMockDeps();
    const service = new PaymentService(deps);

    deps.paymentRepository.findByIdempotencyKey.mockResolvedValueOnce(null);
    deps.householdRepository.findById.mockResolvedValueOnce({
      id: householdId,
      householdCode: 'HK-601',
    });
    deps.mockTx.invoice.findUnique.mockResolvedValueOnce({
      id: invoiceId,
      householdId,
      totalAmount: 1000000,
      paidAmount: 0,
      status: 'UNPAID',
    });
    deps.paymentRepository.createPayment.mockResolvedValueOnce({
      id: paymentId,
      receiptCode: 'PT-202612-ABCDEF',
      householdId,
      invoiceId,
      feeTypeId: null,
      amount: 500000,
      status: 'COMPLETED',
      invoice: { id: invoiceId, totalAmount: 1000000, paidAmount: 0, status: 'UNPAID' },
    });
    deps.paymentRepository.findById.mockResolvedValueOnce({
      id: paymentId,
      receiptCode: 'PT-202612-ABCDEF',
      householdId,
      invoiceId,
      feeTypeId: null,
      amount: 500000,
      status: 'COMPLETED',
      invoice: { id: invoiceId, totalAmount: 1000000, paidAmount: 500000, status: 'PARTIAL' },
    });

    const createdRes = await service.createPayment(
      { householdId, invoiceId, payerName: 'An', amount: 500000 },
      'idem-refresh-1',
      'acc-1'
    );
    expect(deps.paymentRepository.findById).toHaveBeenCalledWith(paymentId, deps.mockTx);
    expect(createdRes.payment.invoice).toMatchObject({ paidAmount: 500000, status: 'PARTIAL' });

    deps.paymentRepository.findById
      .mockResolvedValueOnce({
        id: paymentId,
        householdId,
        invoiceId,
        feeTypeId: null,
        amount: 500000,
        status: 'COMPLETED',
      })
      .mockResolvedValueOnce({
        id: paymentId,
        householdId,
        invoiceId,
        feeTypeId: null,
        amount: 500000,
        status: 'VOIDED',
        invoice: { id: invoiceId, totalAmount: 1000000, paidAmount: 0, status: 'UNPAID' },
      });
    deps.paymentRepository.voidPayment.mockResolvedValueOnce({
      id: paymentId,
      householdId,
      invoiceId,
      feeTypeId: null,
      amount: 500000,
      status: 'VOIDED',
      invoice: { id: invoiceId, totalAmount: 1000000, paidAmount: 500000, status: 'PARTIAL' },
    });

    const voidRes = await service.voidPayment(paymentId, 'Thu nhầm', 'acc-1');
    expect(deps.paymentRepository.findById).toHaveBeenLastCalledWith(paymentId, deps.mockTx);
    expect(voidRes.payment.invoice).toMatchObject({ paidAmount: 0, status: 'UNPAID' });
  });
});
