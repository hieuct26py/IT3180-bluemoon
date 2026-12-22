const { BillingPeriodService } = require('../../../src/services/billingPeriod.service');
const { PaymentService } = require('../../../src/services/payment.service');
const { UtilityService, parseCsvRows } = require('../../../src/services/utility.service');

describe('Billing edge cases (FIXED fee, voluntary guards, Vietnamese CSV aliases)', () => {
  const periodId = '11111111-1111-4111-8111-111111111111';
  const hhId = '22222222-2222-4222-8222-222222222222';
  const feeId = '33333333-3333-4333-8333-333333333333';
  const aptId = '44444444-4444-4444-8444-444444444444';

  test('BillingPeriodService generates FIXED fee items and rejects unsupported methods', async () => {
    const deps = {
      billingPeriodRepository: {
        findById: jest.fn().mockResolvedValue({
          id: periodId,
          code: '2026-12',
          status: 'OPEN',
          dueDate: new Date('2026-12-31'),
        }),
      },
      feeRepository: {
        findActiveByCategory: jest.fn(),
        findByIds: jest.fn(),
      },
      invoiceRepository: {
        findActiveHouseholdsWithApartment: jest
          .fn()
          .mockResolvedValue([{ id: hhId, householdCode: 'HK-601', apartment: { areaSqm: 75.5 } }]),
        findExistingHouseholdIdsByPeriod: jest.fn().mockResolvedValue([]),
        createInvoicesWithItemsTransaction: jest.fn(async (payloads) => payloads),
      },
      eventBus: { publish: jest.fn().mockResolvedValue({}) },
    };

    const service = new BillingPeriodService(deps);

    deps.feeRepository.findActiveByCategory.mockResolvedValueOnce([
      {
        id: feeId,
        code: 'FIXED_TRASH',
        name: 'Phí rác cố định',
        calculationMethod: 'FIXED',
        unitPrice: 30000,
        unit: 'VND/hộ/tháng',
        isActive: true,
      },
    ]);

    const res = await service.generateInvoices(periodId, {}, 'acc-1');
    expect(res.invoices[0].totalAmount).toBe(30000);
    expect(res.invoices[0].items[0]).toMatchObject({
      quantity: 1,
      unitPrice: 30000,
      amount: 30000,
    });

    deps.feeRepository.findActiveByCategory.mockResolvedValueOnce([
      {
        id: feeId,
        code: 'BAD_METHOD',
        name: 'Quỹ tự nguyện',
        calculationMethod: 'VOLUNTARY',
        unitPrice: 0,
        isActive: true,
      },
    ]);
    await expect(service.generateInvoices(periodId, {}, 'acc-1')).rejects.toMatchObject({
      statusCode: 400,
      code: 'UNSUPPORTED_FEE_METHOD',
    });
  });

  test('PaymentService rejects non-VOLUNTARY and inactive feeType direct payments', async () => {
    const mockTx = { invoice: { findUnique: jest.fn() } };
    const deps = {
      paymentRepository: {
        findByIdempotencyKey: jest.fn().mockResolvedValue(null),
        runInTransaction: jest.fn(async (cb) => cb(mockTx)),
        createPayment: jest.fn(),
      },
      householdRepository: {
        findById: jest.fn().mockResolvedValue({ id: hhId, householdCode: 'HK-601' }),
      },
      feeRepository: {
        findById: jest.fn(),
      },
      eventBus: { publish: jest.fn().mockResolvedValue({}) },
    };
    const service = new PaymentService(deps);

    deps.feeRepository.findById.mockResolvedValueOnce({
      id: feeId,
      category: 'MANDATORY',
      isActive: true,
    });
    await expect(
      service.createPayment(
        { householdId: hhId, feeTypeId: feeId, payerName: 'An', amount: 100000 },
        'k1',
        'acc-1'
      )
    ).rejects.toMatchObject({ statusCode: 400, code: 'INVALID_VOLUNTARY_FEE' });

    deps.feeRepository.findById.mockResolvedValueOnce({
      id: feeId,
      category: 'VOLUNTARY',
      isActive: false,
    });
    await expect(
      service.createPayment(
        { householdId: hhId, feeTypeId: feeId, payerName: 'An', amount: 100000 },
        'k2',
        'acc-1'
      )
    ).rejects.toMatchObject({ statusCode: 409, code: 'INACTIVE_FEE_TYPE' });
  });

  test('PaymentService rejects invalid XOR targets when called directly', async () => {
    const service = new PaymentService({
      paymentRepository: {},
      eventBus: { publish: jest.fn() },
    });

    await expect(
      service.createPayment({ householdId: hhId, payerName: 'An', amount: 100000 }, 'k1', 'acc-1')
    ).rejects.toMatchObject({ statusCode: 400, code: 'INVALID_PAYMENT_TARGET' });
  });

  test('parseCsvRows supports Vietnamese header aliases, BOM, and quoted commas', () => {
    const csv = [
      '\uFEFF"Ma Can Ho",loai dich vu,chi so cu,chi so moi,so tien',
      '"601",ELECTRICITY,100,180,210000',
    ].join('\n');

    const rows = parseCsvRows(csv);
    expect(rows).toEqual([
      {
        rowNumber: 2,
        apartmentCode: '601',
        utilityType: 'ELECTRICITY',
        oldIndex: '100',
        newIndex: '180',
        amount: '210000',
      },
    ]);
  });

  test('UtilityService commitImport rejects CLOSED period and missing utility fee type configs', async () => {
    const deps = {
      billingPeriodRepository: {
        findById: jest.fn().mockResolvedValueOnce({ id: periodId, status: 'CLOSED' }),
      },
      feeRepository: { findActiveByCategory: jest.fn() },
      utilityBillRepository: {
        findApartmentsByCodes: jest.fn(),
        findExistingKeysByPeriod: jest.fn(),
      },
      eventBus: { publish: jest.fn() },
    };

    const service = new UtilityService(deps);
    await expect(
      service.commitImport(
        {
          billingPeriodId: periodId,
          rows: [{ apartmentCode: '601', utilityType: 'ELECTRICITY', amount: 100000 }],
        },
        'acc-1'
      )
    ).rejects.toMatchObject({ statusCode: 409, code: 'BILLING_PERIOD_CLOSED' });

    deps.billingPeriodRepository.findById.mockResolvedValueOnce({
      id: periodId,
      code: '2026-12',
      status: 'OPEN',
    });
    deps.utilityBillRepository.findApartmentsByCodes.mockResolvedValueOnce([
      { id: aptId, code: '601', households: [{ id: hhId, householdCode: 'HK-601' }] },
    ]);
    deps.utilityBillRepository.findExistingKeysByPeriod.mockResolvedValueOnce([]);
    deps.feeRepository.findActiveByCategory.mockResolvedValueOnce([]);

    await expect(
      service.commitImport(
        {
          billingPeriodId: periodId,
          rows: [{ apartmentCode: '601', utilityType: 'ELECTRICITY', amount: 100000 }],
        },
        'acc-1'
      )
    ).rejects.toMatchObject({ statusCode: 400, code: 'MISSING_UTILITY_FEE_TYPES' });
  });
});
