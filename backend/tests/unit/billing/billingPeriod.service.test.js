const { BillingPeriodService } = require('../../../src/services/billingPeriod.service');
const {
  IBillingPeriodRepository,
} = require('../../../src/repositories/interfaces/IBillingPeriodRepository');
const {
  PrismaBillingPeriodRepository,
} = require('../../../src/repositories/prisma/PrismaBillingPeriodRepository');
const { DOMAIN_EVENTS } = require('../../../src/events/eventTypes');

describe('BillingPeriodService & BillingPeriodRepository', () => {
  const periodId = '11111111-1111-4111-8111-111111111111';
  const hh1Id = '22222222-2222-4222-8222-222222222222';
  const hh2Id = '33333333-3333-4333-8333-333333333333';
  const feeServiceId = '44444444-4444-4444-8444-444444444444';
  const feeMgmtId = '55555555-5555-4555-8555-555555555555';

  function createMockDeps() {
    return {
      billingPeriodRepository: {
        findMany: jest.fn(),
        findById: jest.fn(),
        findByYearMonth: jest.fn(),
        findByCode: jest.fn(),
        create: jest.fn(),
        updateStatus: jest.fn(),
      },
      feeRepository: {
        findActiveByCategory: jest.fn(),
        findByIds: jest.fn(),
      },
      invoiceRepository: {
        findExistingHouseholdIdsByPeriod: jest.fn(),
        findActiveHouseholdsWithApartment: jest.fn(),
        createInvoicesWithItemsTransaction: jest.fn(),
      },
      eventBus: {
        publish: jest.fn().mockResolvedValue({}),
      },
    };
  }

  test('IBillingPeriodRepository base methods throw not implemented error', async () => {
    const repo = new IBillingPeriodRepository();
    await expect(repo.findMany()).rejects.toThrow('must be implemented');
    await expect(repo.findById(periodId)).rejects.toThrow('must be implemented');
    await expect(repo.findByYearMonth(2026, 12)).rejects.toThrow('must be implemented');
    await expect(repo.findByCode('2026-12')).rejects.toThrow('must be implemented');
    await expect(repo.create({})).rejects.toThrow('must be implemented');
    await expect(repo.updateStatus(periodId, 'CLOSED')).rejects.toThrow('must be implemented');
  });

  test('PrismaBillingPeriodRepository delegates filters and unique queries', async () => {
    const mockPrisma = {
      billingPeriod: {
        findMany: jest.fn().mockResolvedValue([{ id: periodId, code: '2026-12' }]),
        count: jest.fn().mockResolvedValue(1),
        findUnique: jest.fn().mockResolvedValue({ id: periodId, code: '2026-12' }),
        create: jest.fn().mockResolvedValue({ id: periodId, code: '2026-12' }),
        update: jest.fn().mockResolvedValue({ id: periodId, status: 'CLOSED' }),
      },
    };

    const repo = new PrismaBillingPeriodRepository(mockPrisma);
    const listRes = await repo.findMany({ year: 2026, status: 'OPEN', search: '12' });
    expect(listRes.total).toBe(1);

    await repo.findByYearMonth(2026, 12);
    expect(mockPrisma.billingPeriod.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { year_month: { year: 2026, month: 12 } },
      })
    );

    await repo.updateStatus(periodId, 'CLOSED');
    expect(mockPrisma.billingPeriod.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: periodId },
        data: { status: 'CLOSED' },
      })
    );
  });

  test('createBillingPeriod auto-generates code/name and rejects duplicate year+month', async () => {
    const deps = createMockDeps();
    const service = new BillingPeriodService(deps);

    deps.billingPeriodRepository.findByYearMonth.mockResolvedValueOnce({ id: periodId });
    await expect(
      service.createBillingPeriod({ year: 2026, month: 5, dueDate: new Date('2026-05-31') })
    ).rejects.toMatchObject({ statusCode: 409, code: 'DUPLICATE_ENTRY' });

    deps.billingPeriodRepository.findByYearMonth.mockResolvedValueOnce(null);
    deps.billingPeriodRepository.findByCode.mockResolvedValueOnce(null);
    deps.billingPeriodRepository.create.mockResolvedValueOnce({
      id: periodId,
      code: '2026-05',
      name: 'Kỳ thu tháng 05/2026',
      year: 2026,
      month: 5,
      status: 'OPEN',
    });

    const created = await service.createBillingPeriod(
      { year: 2026, month: 5, dueDate: new Date('2026-05-31') },
      'acc-1'
    );
    expect(created.billingPeriod.code).toBe('2026-05');
    expect(deps.eventBus.publish).toHaveBeenCalledWith(
      DOMAIN_EVENTS.BILLING_PERIOD_PUBLISHED,
      'BillingPeriod',
      expect.objectContaining({ action: 'BILLING_PERIOD_CREATED', code: '2026-05' }),
      { entityId: periodId, actorUserId: 'acc-1' }
    );
  });

  test('generateInvoices computes BY_AREA & FIXED fees, stores InvoiceItem snapshots, and blocks duplicate generation', async () => {
    const deps = createMockDeps();
    const service = new BillingPeriodService(deps);
    const dueDate = new Date('2026-12-31');

    deps.billingPeriodRepository.findById.mockResolvedValue({
      id: periodId,
      code: '2026-12',
      status: 'OPEN',
      dueDate,
    });
    deps.feeRepository.findActiveByCategory.mockResolvedValue([
      {
        id: feeServiceId,
        code: 'SERVICE_FEE',
        name: 'Phí dịch vụ chung cư',
        calculationMethod: 'BY_AREA',
        unitPrice: 5000,
        unit: 'VND/m2',
        isActive: true,
      },
      {
        id: feeMgmtId,
        code: 'MANAGEMENT_FEE',
        name: 'Phí quản lý chung cư',
        calculationMethod: 'BY_AREA',
        unitPrice: 7000,
        unit: 'VND/m2',
        isActive: true,
      },
    ]);
    deps.invoiceRepository.findActiveHouseholdsWithApartment.mockResolvedValue([
      { id: hh1Id, householdCode: 'HK-601', apartment: { areaSqm: 75.5 } },
      { id: hh2Id, householdCode: 'HK-K101', apartment: { areaSqm: 120 } },
    ]);
    deps.invoiceRepository.findExistingHouseholdIdsByPeriod.mockResolvedValueOnce([]);
    deps.invoiceRepository.createInvoicesWithItemsTransaction.mockImplementationOnce(
      async (payloads) =>
        payloads.map((p, idx) => ({
          id: `inv-${idx + 1}`,
          ...p,
          paidAmount: 0,
          status: 'UNPAID',
        }))
    );

    const generated = await service.generateInvoices(periodId, {}, 'acc-1');
    expect(generated.generatedCount).toBe(2);

    const txPayloads = deps.invoiceRepository.createInvoicesWithItemsTransaction.mock.calls[0][0];
    expect(txPayloads[0]).toMatchObject({
      invoiceCode: 'INV-2026-12-HK-601',
      totalAmount: 906000, // 75.5 * (5000 + 7000)
    });
    expect(txPayloads[0].items).toEqual([
      expect.objectContaining({
        feeTypeId: feeServiceId,
        feeName: 'Phí dịch vụ chung cư',
        quantity: 75.5,
        unitPrice: 5000,
        amount: 377500,
      }),
      expect.objectContaining({
        feeTypeId: feeMgmtId,
        feeName: 'Phí quản lý chung cư',
        quantity: 75.5,
        unitPrice: 7000,
        amount: 528500,
      }),
    ]);

    // Duplicate generation guard when skipExisting is false
    deps.invoiceRepository.findExistingHouseholdIdsByPeriod.mockResolvedValueOnce([hh1Id]);
    await expect(
      service.generateInvoices(periodId, { skipExisting: false }, 'acc-1')
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'DUPLICATE_PERIOD_GENERATION',
    });

    // skipExisting = true only generates for hh2Id
    deps.invoiceRepository.findExistingHouseholdIdsByPeriod.mockResolvedValueOnce([hh1Id]);
    deps.invoiceRepository.createInvoicesWithItemsTransaction.mockResolvedValueOnce([
      { id: 'inv-2', invoiceCode: 'INV-2026-12-HK-K101', totalAmount: 1440000 },
    ]);
    const partialGen = await service.generateInvoices(periodId, { skipExisting: true }, 'acc-1');
    expect(partialGen.generatedCount).toBe(1);
  });

  test('generateInvoices rejects CLOSED period and closeBillingPeriod prevents double close', async () => {
    const deps = createMockDeps();
    const service = new BillingPeriodService(deps);

    deps.billingPeriodRepository.findById.mockResolvedValueOnce({
      id: periodId,
      code: '2026-12',
      status: 'CLOSED',
    });
    await expect(service.generateInvoices(periodId, {})).rejects.toMatchObject({
      statusCode: 409,
      code: 'BILLING_PERIOD_CLOSED',
    });

    deps.billingPeriodRepository.findById.mockResolvedValueOnce({
      id: periodId,
      code: '2026-12',
      status: 'OPEN',
    });
    deps.billingPeriodRepository.updateStatus.mockResolvedValueOnce({
      id: periodId,
      code: '2026-12',
      status: 'CLOSED',
    });

    const closed = await service.closeBillingPeriod(periodId, 'admin-1');
    expect(closed.billingPeriod.status).toBe('CLOSED');

    deps.billingPeriodRepository.findById.mockResolvedValueOnce({
      id: periodId,
      code: '2026-12',
      status: 'CLOSED',
    });
    await expect(service.closeBillingPeriod(periodId, 'admin-1')).rejects.toMatchObject({
      statusCode: 409,
      code: 'BILLING_PERIOD_ALREADY_CLOSED',
    });
  });

  test('generateInvoices appends missing mandatory fees after utility import or parking calculation', async () => {
    const {
      PrismaInvoiceRepository,
    } = require('../../../src/repositories/prisma/PrismaInvoiceRepository');
    const deps = createMockDeps();
    deps.invoiceRepository.findInvoicesWithFeeTypeIdsByPeriod = jest.fn();
    const service = new BillingPeriodService(deps);

    deps.billingPeriodRepository.findById.mockResolvedValue({
      id: periodId,
      code: '2026-12',
      status: 'OPEN',
      dueDate: new Date('2026-12-31'),
    });
    deps.feeRepository.findActiveByCategory.mockResolvedValue([
      {
        id: feeServiceId,
        code: 'SERVICE_FEE',
        name: 'Phí dịch vụ',
        calculationMethod: 'BY_AREA',
        unitPrice: 5000,
        unit: 'VND/m2',
        isActive: true,
      },
      {
        id: feeMgmtId,
        code: 'MANAGEMENT_FEE',
        name: 'Phí quản lý',
        calculationMethod: 'BY_AREA',
        unitPrice: 7000,
        unit: 'VND/m2',
        isActive: true,
      },
    ]);
    deps.invoiceRepository.findActiveHouseholdsWithApartment.mockResolvedValue([
      { id: hh1Id, householdCode: 'HK-601', apartment: { areaSqm: 75.5 } },
      { id: hh2Id, householdCode: 'HK-K101', apartment: { areaSqm: 100 } },
    ]);

    // Case 1: hh1Id chỉ có khoản thu hộ UTILITY -> generate(skipExisting: true) vẫn bù đủ 2 phí bắt buộc
    deps.invoiceRepository.findInvoicesWithFeeTypeIdsByPeriod.mockResolvedValueOnce([
      { id: 'inv-1', householdId: hh1Id, items: [{ feeTypeId: 'fee-water-1' }] },
    ]);
    deps.invoiceRepository.createInvoicesWithItemsTransaction.mockImplementationOnce(
      async (payloads) => payloads
    );
    const afterUtility = await service.generateInvoices(periodId, { skipExisting: true }, 'acc-1');
    expect(afterUtility.generatedCount).toBe(2);
    expect(afterUtility.invoices[0].items).toHaveLength(2);

    // Case 2: cả 2 hộ đều đã có PARKING -> generate(skipExisting: true) không báo 409 mà bù đủ phí bắt buộc
    deps.invoiceRepository.findInvoicesWithFeeTypeIdsByPeriod.mockResolvedValueOnce([
      { id: 'inv-1', householdId: hh1Id, items: [{ feeTypeId: 'fee-parking-1' }] },
      { id: 'inv-2', householdId: hh2Id, items: [{ feeTypeId: 'fee-parking-1' }] },
    ]);
    deps.invoiceRepository.createInvoicesWithItemsTransaction.mockImplementationOnce(
      async (payloads) => payloads
    );
    const afterParking = await service.generateInvoices(periodId, { skipExisting: true }, 'acc-1');
    expect(afterParking.generatedCount).toBe(2);

    // Case 3: đã có phí bắt buộc và skipExisting=false -> vẫn chặn 409
    deps.invoiceRepository.findInvoicesWithFeeTypeIdsByPeriod.mockResolvedValueOnce([
      { id: 'inv-1', householdId: hh1Id, items: [{ feeTypeId: feeServiceId }] },
    ]);
    await expect(
      service.generateInvoices(periodId, { skipExisting: false }, 'acc-1')
    ).rejects.toMatchObject({ statusCode: 409, code: 'DUPLICATE_PERIOD_GENERATION' });

    // Case 4: PrismaInvoiceRepository.createInvoicesWithItemsTransaction giữ paidAmount khi gộp thêm phí bắt buộc
    const mockTx = {
      invoice: {
        findUnique: jest.fn().mockResolvedValueOnce({
          id: 'inv-1',
          totalAmount: 130000,
          paidAmount: 130000,
          status: 'PAID',
          household: { apartmentId: 'apt-601' },
          items: [{ feeTypeId: 'fee-water-1' }],
        }),
        create: jest.fn(),
        update: jest.fn().mockResolvedValueOnce({
          id: 'inv-1',
          totalAmount: 1036000,
          paidAmount: 130000,
          status: 'PARTIAL',
        }),
      },
      invoiceItem: { createMany: jest.fn().mockResolvedValueOnce({ count: 2 }) },
      utilityBill: { updateMany: jest.fn().mockResolvedValueOnce({ count: 1 }) },
    };
    const repo = new PrismaInvoiceRepository({ $transaction: jest.fn((cb) => cb(mockTx)) });
    const merged = await repo.createInvoicesWithItemsTransaction([
      {
        invoiceCode: 'INV-2026-12-HK-601',
        billingPeriodId: periodId,
        householdId: hh1Id,
        totalAmount: 906000,
        dueDate: new Date('2026-12-31'),
        items: [
          { feeTypeId: feeServiceId, feeName: 'Phí dịch vụ', quantity: 75.5, unitPrice: 5000, amount: 377500 },
          { feeTypeId: feeMgmtId, feeName: 'Phí quản lý', quantity: 75.5, unitPrice: 7000, amount: 528500 },
        ],
      },
    ]);
    expect(mockTx.invoiceItem.createMany).toHaveBeenCalledTimes(1);
    expect(mockTx.invoice.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'inv-1' },
        data: { totalAmount: 1036000, status: 'PARTIAL' },
      })
    );
    expect(mockTx.utilityBill.updateMany).toHaveBeenCalledWith({
      where: { billingPeriodId: periodId, apartmentId: 'apt-601', status: 'PAID' },
      data: { status: 'BILLED' },
    });
    expect(merged[0]).toMatchObject({ totalAmount: 1036000, paidAmount: 130000, status: 'PARTIAL' });
  });
});
