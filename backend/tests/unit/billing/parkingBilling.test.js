const express = require('express');
const request = require('supertest');
const { BillingPeriodService } = require('../../../src/services/billingPeriod.service');
const {
  createBillingPeriodController,
} = require('../../../src/controllers/billingPeriod.controller');
const { createBillingPeriodRoutes } = require('../../../src/routes/billingPeriod.routes');
const {
  PrismaInvoiceRepository,
} = require('../../../src/repositories/prisma/PrismaInvoiceRepository');
const { errorHandler } = require('../../../src/middlewares/errorHandler');
const { requireRole } = require('../../../src/middlewares/authMiddleware');
const { DOMAIN_EVENTS } = require('../../../src/events/eventTypes');

describe('Parking fee billing (POST /api/billing-periods/:id/calculate-parking)', () => {
  const periodId = '11111111-1111-4111-8111-111111111111';
  const hh1Id = '22222222-2222-4222-8222-222222222222';
  const motoFeeId = '33333333-3333-4333-8333-333333333333';
  const carFeeId = '44444444-4444-4444-8444-444444444444';

  function createMockDeps() {
    return {
      billingPeriodRepository: {
        findById: jest.fn(),
      },
      feeRepository: {
        findActiveByCategory: jest.fn(),
      },
      invoiceRepository: {
        findActiveHouseholdsWithVehicles: jest.fn(),
        upsertInvoiceItemsByCategoryTransaction: jest.fn(),
      },
      eventBus: {
        publish: jest.fn().mockResolvedValue({}),
      },
    };
  }

  test('calculateParkingFees aggregates active motorbikes/cars and emits domain event', async () => {
    const deps = createMockDeps();
    const service = new BillingPeriodService(deps);

    deps.billingPeriodRepository.findById.mockResolvedValueOnce({
      id: periodId,
      code: '2026-12',
      year: 2026,
      month: 12,
      dueDate: new Date('2026-12-31'),
      status: 'OPEN',
    });
    deps.feeRepository.findActiveByCategory.mockResolvedValueOnce([
      { id: motoFeeId, code: 'PARKING_MOTORBIKE', name: 'Phí gửi xe máy', unitPrice: 70000 },
      { id: carFeeId, code: 'PARKING_CAR', name: 'Phí gửi ô tô', unitPrice: 1200000 },
    ]);
    deps.invoiceRepository.findActiveHouseholdsWithVehicles.mockResolvedValueOnce([
      {
        id: hh1Id,
        householdCode: 'HK-601',
        vehicles: [
          { vehicleType: 'MOTORBIKE', isActive: true, registeredAt: '2026-01-01' },
          { vehicleType: 'MOTORBIKE', isActive: true, registeredAt: '2026-05-01' },
          { vehicleType: 'CAR', isActive: true, registeredAt: '2026-03-01' },
          {
            vehicleType: 'CAR',
            isActive: false,
            registeredAt: '2026-01-01',
            unregisteredAt: '2026-10-15',
          },
        ],
      },
    ]);
    deps.invoiceRepository.upsertInvoiceItemsByCategoryTransaction.mockResolvedValueOnce([
      { id: 'inv-1', totalAmount: 1340000 },
    ]);

    const res = await service.calculateParkingFees(periodId, { proRata: false }, 'acc-1');
    expect(res.summary).toEqual({
      processedHouseholds: 1,
      affectedInvoices: 1,
      totalMotorbikes: 2,
      totalCars: 1,
      totalParkingAmount: 1340000,
      proRata: false,
    });
    expect(deps.eventBus.publish).toHaveBeenCalledWith(
      DOMAIN_EVENTS.BILLING_PERIOD_PUBLISHED,
      'BillingPeriod',
      expect.objectContaining({
        action: 'PARKING_FEES_CALCULATED',
        totalMotorbikes: 2,
        totalCars: 1,
        totalParkingAmount: 1340000,
      }),
      { entityId: periodId, actorUserId: 'acc-1' }
    );
  });

  test('calculateParkingFees rejects CLOSED billing periods and missing fee configs', async () => {
    const deps = createMockDeps();
    const service = new BillingPeriodService(deps);

    deps.billingPeriodRepository.findById.mockResolvedValueOnce({
      id: periodId,
      status: 'CLOSED',
    });
    await expect(service.calculateParkingFees(periodId)).rejects.toMatchObject({
      statusCode: 409,
      code: 'BILLING_PERIOD_CLOSED',
    });

    deps.billingPeriodRepository.findById.mockResolvedValueOnce({
      id: periodId,
      year: 2026,
      month: 12,
      status: 'OPEN',
    });
    deps.feeRepository.findActiveByCategory.mockResolvedValueOnce([]);
    await expect(service.calculateParkingFees(periodId)).rejects.toMatchObject({
      statusCode: 400,
      code: 'NO_ACTIVE_PARKING_FEE_TYPES',
    });
  });

  test('PrismaInvoiceRepository.upsertInvoiceItemsByCategoryTransaction replaces PARKING items and guards paidAmount', async () => {
    const mockTx = {
      invoice: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      invoiceItem: {
        deleteMany: jest.fn(),
        createMany: jest.fn(),
      },
    };
    const mockPrisma = {
      $transaction: jest.fn(async (cb) => cb(mockTx)),
    };
    const repo = new PrismaInvoiceRepository(mockPrisma);

    const billingPeriod = { id: periodId, code: '2026-12', dueDate: new Date('2026-12-31') };
    const household = { id: hh1Id, householdCode: 'HK-601' };

    // Existing invoice with paidAmount 200000, non-parking item 500000, old parking 70000 -> new parking 140000
    mockTx.invoice.findUnique.mockResolvedValueOnce({
      id: 'inv-1',
      paidAmount: 200000,
      items: [
        { id: 'item-svc', amount: 500000, feeType: { category: 'MANDATORY' } },
        { id: 'item-park-old', amount: 70000, feeType: { category: 'PARKING' } },
      ],
    });
    mockTx.invoice.update.mockResolvedValueOnce({
      id: 'inv-1',
      totalAmount: 640000,
      status: 'PARTIAL',
    });

    const updated = await repo.upsertInvoiceItemsByCategoryTransaction(
      billingPeriod,
      [
        {
          household,
          items: [
            {
              feeTypeId: motoFeeId,
              feeName: 'Xe máy',
              quantity: 2,
              unitPrice: 70000,
              amount: 140000,
            },
          ],
        },
      ],
      'PARKING'
    );
    expect(mockTx.invoiceItem.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['item-park-old'] } },
    });
    expect(mockTx.invoiceItem.createMany).toHaveBeenCalled();
    expect(mockTx.invoice.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { totalAmount: 640000, status: 'PARTIAL' },
      })
    );
    expect(updated).toHaveLength(1);

    // Guard when new total < paidAmount
    mockTx.invoice.findUnique.mockResolvedValueOnce({
      id: 'inv-1',
      paidAmount: 600000,
      items: [{ id: 'item-svc', amount: 500000, feeType: { category: 'MANDATORY' } }],
    });
    await expect(
      repo.upsertInvoiceItemsByCategoryTransaction(
        billingPeriod,
        [{ household, items: [] }],
        'PARKING'
      )
    ).rejects.toMatchObject({ statusCode: 409, code: 'INVOICE_TOTAL_BELOW_PAID' });
  });

  test('route enforces RBAC (STAFF 403, ACCOUNTANT 200)', async () => {
    const mockService = {
      listBillingPeriods: jest.fn(),
      createBillingPeriod: jest.fn(),
      generateInvoices: jest.fn(),
      closeBillingPeriod: jest.fn(),
      calculateParkingFees: jest.fn().mockResolvedValue({
        summary: { totalParkingAmount: 1340000 },
        invoices: [],
      }),
    };

    const buildApp = (role) => {
      const app = express();
      app.use(express.json());
      app.use(
        '/api/billing-periods',
        createBillingPeriodRoutes({
          billingPeriodController: createBillingPeriodController(mockService),
          authenticate: (req, _res, next) => {
            req.user = { sub: 'u1', role };
            next();
          },
          verifyActiveUser: (_req, _res, next) => next(),
          requireRole,
        })
      );
      app.use(errorHandler);
      return app;
    };

    expect(
      (await request(buildApp('STAFF')).post(`/api/billing-periods/${periodId}/calculate-parking`))
        .status
    ).toBe(403);

    const okRes = await request(buildApp('ACCOUNTANT'))
      .post(`/api/billing-periods/${periodId}/calculate-parking`)
      .send();
    expect(okRes.status).toBe(200);
    expect(mockService.calculateParkingFees).toHaveBeenCalledWith(
      periodId,
      { proRata: false, recalculate: true },
      'u1'
    );
  });
});
