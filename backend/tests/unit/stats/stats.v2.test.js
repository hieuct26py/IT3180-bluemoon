const express = require('express');
const request = require('supertest');
const { StatsService } = require('../../../src/services/stats.service');
const { PrismaStatsRepository } = require('../../../src/repositories/prisma/PrismaStatsRepository');
const {
  voluntaryStatsQuerySchema,
  v2SummaryQuerySchema,
} = require('../../../src/validators/stats.validator');
const { createStatsController } = require('../../../src/controllers/stats.controller');
const { createStatsRoutes } = require('../../../src/routes/stats.routes');
const { AppError, errorHandler } = require('../../../src/middlewares/errorHandler');
const { requireRole } = require('../../../src/middlewares/authMiddleware');

const PERIOD_ID = '11111111-1111-4111-8111-111111111111';

describe('Stats v2 summary & voluntary date-range alignment (FR-24)', () => {
  const sampleV2Data = {
    billingPeriod: {
      id: PERIOD_ID,
      code: '2026-12',
      name: 'Tháng 12/2026',
      year: 2026,
      month: 12,
      status: 'OPEN',
    },
    vehicleGroups: [
      { vehicleType: 'MOTORBIKE', _count: { id: 12 } },
      { vehicleType: 'CAR', _count: { id: 4 } },
    ],
    parkingInvoiceItems: [
      // Hóa đơn đã thanh toán đủ -> thu đủ 1.200.000
      {
        amount: 1200000,
        invoice: { totalAmount: 2000000, paidAmount: 2000000, status: 'PAID' },
      },
      // Hóa đơn trả một phần (50%) -> thu phân bổ 70.000
      {
        amount: 140000,
        invoice: { totalAmount: 280000, paidAmount: 140000, status: 'PARTIAL' },
      },
      // Hóa đơn chưa thanh toán -> thu 0
      {
        amount: 70000,
        invoice: { totalAmount: 500000, paidAmount: 0, status: 'UNPAID' },
      },
    ],
    utilityBills: [
      {
        id: 'ub-1',
        billingPeriodId: PERIOD_ID,
        apartmentId: 'apt-1',
        utilityType: 'ELECTRICITY',
        oldIndex: 100,
        newIndex: 250,
        amount: 600000,
        status: 'PAID',
        apartment: { id: 'apt-1', code: '601', floor: 6 },
        billingPeriod: { id: PERIOD_ID, code: '2026-12', name: 'Tháng 12/2026' },
      },
      {
        id: 'ub-2',
        billingPeriodId: PERIOD_ID,
        apartmentId: 'apt-2',
        utilityType: 'WATER',
        oldIndex: 10,
        newIndex: 20,
        amount: 150000,
        status: 'BILLED',
        apartment: { id: 'apt-2', code: '602', floor: 6 },
        billingPeriod: { id: PERIOD_ID, code: '2026-12', name: 'Tháng 12/2026' },
      },
      {
        id: 'ub-3',
        billingPeriodId: PERIOD_ID,
        apartmentId: 'apt-1',
        utilityType: 'INTERNET',
        oldIndex: null,
        newIndex: null,
        amount: 250000,
        status: 'IMPORTED',
        apartment: { id: 'apt-1', code: '601', floor: 6 },
        billingPeriod: { id: PERIOD_ID, code: '2026-12', name: 'Tháng 12/2026' },
      },
    ],
  };

  describe('Validators', () => {
    test('v2SummaryQuerySchema accepts empty query or valid UUID and rejects invalid UUID', () => {
      expect(v2SummaryQuerySchema.parse({})).toEqual({});
      expect(v2SummaryQuerySchema.parse({ billingPeriodId: PERIOD_ID })).toEqual({
        billingPeriodId: PERIOD_ID,
      });
      expect(v2SummaryQuerySchema.safeParse({ billingPeriodId: 'invalid' }).success).toBe(false);
    });

    test('voluntaryStatsQuerySchema rejects invalid calendar dates and datetime strings while allowing leap day', () => {
      expect(voluntaryStatsQuerySchema.safeParse({ from: '2026-02-30' }).success).toBe(false);
      expect(voluntaryStatsQuerySchema.safeParse({ to: '2026-12-20T08:00:00Z' }).success).toBe(
        false
      );

      const leap = voluntaryStatsQuerySchema.parse({ from: '2028-02-29', to: '2028-02-29' });
      expect(leap.from).toEqual(new Date('2028-02-29T00:00:00.000Z'));
      expect(leap.to).toEqual(new Date('2028-02-29T00:00:00.000Z'));
    });
  });

  describe('PrismaStatsRepository', () => {
    test('getVoluntaryStats uses [gte startOfDay, lt startOfNextDay) date range', async () => {
      const mockPrisma = {
        feeType: { findMany: jest.fn().mockResolvedValueOnce([]) },
        payment: { findMany: jest.fn().mockResolvedValueOnce([]) },
      };
      const repo = new PrismaStatsRepository(mockPrisma);

      await repo.getVoluntaryStats({
        from: new Date('2026-12-20T00:00:00.000Z'),
        to: new Date('2026-12-20T00:00:00.000Z'),
      });

      expect(mockPrisma.payment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'COMPLETED',
            invoiceId: null,
            paymentDate: {
              gte: new Date('2026-12-20T00:00:00.000Z'),
              lt: new Date('2026-12-21T00:00:00.000Z'),
            },
          }),
        })
      );
    });
  });

  describe('StatsService.getV2Summary', () => {
    test('separates parking revenue from pass-through utility totals, breakdowns and items', async () => {
      const mockRepo = {
        getV2SummaryData: jest.fn().mockResolvedValueOnce(sampleV2Data),
      };
      const service = new StatsService({ statsRepository: mockRepo });
      const result = await service.getV2Summary({ billingPeriodId: PERIOD_ID });

      expect(result.billingPeriod.code).toBe('2026-12');
      expect(result.parking).toEqual({
        activeVehicles: 16,
        motorbikeCount: 12,
        carCount: 4,
        totalDue: 1410000,
        totalCollected: 1270000,
        totalOutstanding: 140000,
      });

      expect(result.utilities.totalAmount).toBe(1000000);
      expect(result.utilities.totalCount).toBe(3);
      expect(result.utilities.byType).toEqual([
        {
          utilityType: 'ELECTRICITY',
          count: 1,
          totalAmount: 600000,
          importedCount: 0,
          importedAmount: 0,
          billedCount: 0,
          billedAmount: 0,
          paidCount: 1,
          paidAmount: 600000,
        },
        {
          utilityType: 'WATER',
          count: 1,
          totalAmount: 150000,
          importedCount: 0,
          importedAmount: 0,
          billedCount: 1,
          billedAmount: 150000,
          paidCount: 0,
          paidAmount: 0,
        },
        {
          utilityType: 'INTERNET',
          count: 1,
          totalAmount: 250000,
          importedCount: 1,
          importedAmount: 250000,
          billedCount: 0,
          billedAmount: 0,
          paidCount: 0,
          paidAmount: 0,
        },
      ]);
      expect(result.utilities.byStatus).toEqual([
        { status: 'IMPORTED', count: 1, totalAmount: 250000 },
        { status: 'BILLED', count: 1, totalAmount: 150000 },
        { status: 'PAID', count: 1, totalAmount: 600000 },
      ]);
      expect(result.items).toHaveLength(3);
      expect(result.items[0]).toMatchObject({
        id: 'ub-1',
        apartmentCode: '601',
        utilityType: 'ELECTRICITY',
        amount: 600000,
        status: 'PAID',
      });
    });

    test('works without billingPeriodId and throws 404 when specified period is missing', async () => {
      const mockRepo = {
        getV2SummaryData: jest
          .fn()
          .mockResolvedValueOnce({
            billingPeriod: null,
            vehicleGroups: [],
            parkingInvoiceItems: [],
            utilityBills: [],
          })
          .mockResolvedValueOnce(null),
      };
      const service = new StatsService({ statsRepository: mockRepo });

      const allResult = await service.getV2Summary();
      expect(allResult.billingPeriod).toBeNull();
      expect(allResult.parking.activeVehicles).toBe(0);
      expect(allResult.utilities.totalAmount).toBe(0);
      expect(allResult.utilities.byType).toHaveLength(3);

      await expect(service.getV2Summary({ billingPeriodId: PERIOD_ID })).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
      });
    });
  });

  describe('GET /api/stats/v2-summary RBAC', () => {
    function buildApp({ role = 'ACCOUNTANT', authenticated = true }) {
      const mockRepo = {
        getV2SummaryData: jest.fn().mockResolvedValue(sampleV2Data),
        getVoluntaryStats: jest.fn().mockResolvedValue({ feeTypes: [], payments: [] }),
      };
      const app = express();
      app.use(
        '/api/stats',
        createStatsRoutes({
          statsController: createStatsController(new StatsService({ statsRepository: mockRepo })),
          authenticate: (req, _res, next) => {
            if (!authenticated) {
              return next(new AppError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập'));
            }
            req.user = { sub: 'u1', role };
            return next();
          },
          verifyActiveUser: (_req, _res, next) => next(),
          requireRole,
        })
      );
      app.use(errorHandler);
      return app;
    }

    test('enforces 401 unauthenticated, 403 STAFF, 400 invalid UUID and 200 for ADMIN/ACCOUNTANT', async () => {
      expect(
        (await request(buildApp({ authenticated: false })).get('/api/stats/v2-summary')).status
      ).toBe(401);
      expect((await request(buildApp({ role: 'STAFF' })).get('/api/stats/v2-summary')).status).toBe(
        403
      );

      const accountantApp = buildApp({ role: 'ACCOUNTANT' });
      expect(
        (await request(accountantApp).get('/api/stats/v2-summary?billingPeriodId=bad')).status
      ).toBe(400);
      const okRes = await request(accountantApp).get(
        `/api/stats/v2-summary?billingPeriodId=${PERIOD_ID}`
      );
      expect(okRes.status).toBe(200);
      expect(okRes.body.success).toBe(true);
      expect(okRes.body.data.parking.activeVehicles).toBe(16);

      const adminRes = await request(buildApp({ role: 'ADMIN' })).get('/api/stats/v2-summary');
      expect(adminRes.status).toBe(200);

      const badVoluntary = await request(accountantApp).get('/api/stats/voluntary?from=2026-02-30');
      expect(badVoluntary.status).toBe(400);
    });
  });
});
