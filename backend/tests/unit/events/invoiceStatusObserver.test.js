const { DomainEventBus } = require('../../../src/events/DomainEventBus');
const { DOMAIN_EVENTS } = require('../../../src/events/eventTypes');
const { InvoiceStatusObserver } = require('../../../src/events/observers/InvoiceStatusObserver');

describe('InvoiceStatusObserver', () => {
  const invoiceId = '11111111-1111-4111-8111-111111111111';

  beforeEach(() => {
    DomainEventBus.getInstance().clearObservers();
  });

  afterEach(() => {
    DomainEventBus.getInstance().clearObservers();
  });

  test('supports only PAYMENT_RECORDED and PAYMENT_VOIDED', () => {
    const observer = new InvoiceStatusObserver({});
    expect(observer.supports(DOMAIN_EVENTS.PAYMENT_RECORDED)).toBe(true);
    expect(observer.supports(DOMAIN_EVENTS.PAYMENT_VOIDED)).toBe(true);
    expect(observer.supports(DOMAIN_EVENTS.FEE_PRICE_UPDATED)).toBe(false);
    expect(observer.supports(DOMAIN_EVENTS.ACCOUNT_CREATED)).toBe(false);
  });

  test('transitions invoice status UNPAID -> PARTIAL -> PAID on PAYMENT_RECORDED', async () => {
    const mockPrisma = {
      invoice: {
        findUnique: jest
          .fn()
          .mockResolvedValueOnce({
            id: invoiceId,
            totalAmount: 906000,
            paidAmount: 0,
            status: 'UNPAID',
          })
          .mockResolvedValueOnce({
            id: invoiceId,
            totalAmount: 906000,
            paidAmount: 400000,
            status: 'PARTIAL',
          }),
        update: jest.fn().mockImplementation(async ({ data }) => ({ id: invoiceId, ...data })),
      },
    };

    const bus = DomainEventBus.getInstance();
    bus.subscribe(new InvoiceStatusObserver(mockPrisma));

    await bus.publish(
      DOMAIN_EVENTS.PAYMENT_RECORDED,
      'Payment',
      { invoiceId, amount: 400000 },
      { entityId: 'pay-1', actorUserId: 'acc-1' }
    );

    expect(mockPrisma.invoice.update).toHaveBeenNthCalledWith(1, {
      where: { id: invoiceId },
      data: { paidAmount: 400000, status: 'PARTIAL' },
    });

    await bus.publish(
      DOMAIN_EVENTS.PAYMENT_RECORDED,
      'Payment',
      { invoiceId, amount: 506000 },
      { entityId: 'pay-2', actorUserId: 'acc-1' }
    );

    expect(mockPrisma.invoice.update).toHaveBeenNthCalledWith(2, {
      where: { id: invoiceId },
      data: { paidAmount: 906000, status: 'PAID' },
    });
  });

  test('rolls back invoice status PAID -> PARTIAL -> UNPAID on PAYMENT_VOIDED and supports tx', async () => {
    const mockTx = {
      invoice: {
        findUnique: jest
          .fn()
          .mockResolvedValueOnce({
            id: invoiceId,
            totalAmount: 906000,
            paidAmount: 906000,
            status: 'PAID',
          })
          .mockResolvedValueOnce({
            id: invoiceId,
            totalAmount: 906000,
            paidAmount: 400000,
            status: 'PARTIAL',
          }),
        update: jest.fn().mockImplementation(async ({ data }) => ({ id: invoiceId, ...data })),
      },
    };

    const observer = new InvoiceStatusObserver({
      invoice: { findUnique: jest.fn(), update: jest.fn() },
    });

    await observer.handle({
      type: DOMAIN_EVENTS.PAYMENT_VOIDED,
      entityType: 'Payment',
      payload: { invoiceId, amount: 506000, tx: mockTx },
    });

    expect(mockTx.invoice.update).toHaveBeenNthCalledWith(1, {
      where: { id: invoiceId },
      data: { paidAmount: 400000, status: 'PARTIAL' },
    });

    await observer.handle({
      type: DOMAIN_EVENTS.PAYMENT_VOIDED,
      entityType: 'Payment',
      payload: { invoiceId, amount: 400000, tx: mockTx },
    });

    expect(mockTx.invoice.update).toHaveBeenNthCalledWith(2, {
      where: { id: invoiceId },
      data: { paidAmount: 0, status: 'UNPAID' },
    });
  });

  test('ignores voluntary payments without invoiceId and guards against overpayment or missing invoice', async () => {
    const mockPrisma = {
      invoice: {
        findUnique: jest
          .fn()
          .mockResolvedValueOnce({
            id: invoiceId,
            totalAmount: 500000,
            paidAmount: 300000,
            status: 'PARTIAL',
          })
          .mockResolvedValueOnce(null),
        update: jest.fn(),
      },
    };

    const observer = new InvoiceStatusObserver(mockPrisma);

    const voluntaryRes = await observer.handle({
      type: DOMAIN_EVENTS.PAYMENT_RECORDED,
      entityType: 'Payment',
      payload: { invoiceId: null, feeTypeId: 'fee-vol-1', amount: 200000 },
    });
    expect(voluntaryRes).toBeNull();
    expect(mockPrisma.invoice.findUnique).not.toHaveBeenCalled();

    await expect(
      observer.handle({
        type: DOMAIN_EVENTS.PAYMENT_RECORDED,
        entityType: 'Payment',
        payload: { invoiceId, amount: 250000 },
      })
    ).rejects.toMatchObject({ statusCode: 409, code: 'OVERPAYMENT' });

    await expect(
      observer.handle({
        type: DOMAIN_EVENTS.PAYMENT_RECORDED,
        entityType: 'Payment',
        payload: { invoiceId, amount: 100000 },
      })
    ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
  });

  test('syncs utilityBill status BILLED <-> PAID when invoice transitions to/from PAID', async () => {
    const billingPeriodId = '22222222-2222-4222-8222-222222222222';
    const apartmentId = '33333333-3333-4333-8333-333333333333';
    const mockTx = {
      invoice: {
        findUnique: jest
          .fn()
          .mockResolvedValueOnce({
            id: invoiceId,
            billingPeriodId,
            totalAmount: 1000000,
            paidAmount: 0,
            status: 'UNPAID',
            household: { apartmentId },
          })
          .mockResolvedValueOnce({
            id: invoiceId,
            billingPeriodId,
            totalAmount: 1000000,
            paidAmount: 500000,
            status: 'PARTIAL',
            household: { apartmentId },
          })
          .mockResolvedValueOnce({
            id: invoiceId,
            billingPeriodId,
            totalAmount: 1000000,
            paidAmount: 1000000,
            status: 'PAID',
            household: { apartmentId },
          }),
        update: jest.fn().mockImplementation(async ({ data }) => ({ id: invoiceId, ...data })),
      },
      utilityBill: {
        updateMany: jest.fn().mockResolvedValue({ count: 3 }),
      },
    };

    const observer = new InvoiceStatusObserver({});

    // PARTIAL -> không cập nhật utilityBill
    await observer.handle({
      type: DOMAIN_EVENTS.PAYMENT_RECORDED,
      entityType: 'Payment',
      payload: { invoiceId, amount: 500000, tx: mockTx },
    });
    expect(mockTx.utilityBill.updateMany).not.toHaveBeenCalled();

    // PAID -> chuyển BILLED sang PAID
    await observer.handle({
      type: DOMAIN_EVENTS.PAYMENT_RECORDED,
      entityType: 'Payment',
      payload: { invoiceId, amount: 500000, tx: mockTx },
    });
    expect(mockTx.utilityBill.updateMany).toHaveBeenNthCalledWith(1, {
      where: { billingPeriodId, apartmentId, status: 'BILLED' },
      data: { status: 'PAID' },
    });

    // Hủy phiếu thu làm hóa đơn rời PAID -> đưa utilityBill về BILLED
    await observer.handle({
      type: DOMAIN_EVENTS.PAYMENT_VOIDED,
      entityType: 'Payment',
      payload: { invoiceId, amount: 500000, tx: mockTx },
    });
    expect(mockTx.utilityBill.updateMany).toHaveBeenNthCalledWith(2, {
      where: { billingPeriodId, apartmentId, status: 'PAID' },
      data: { status: 'BILLED' },
    });
  });
});
