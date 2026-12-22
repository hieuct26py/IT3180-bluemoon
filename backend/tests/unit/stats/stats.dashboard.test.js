const express = require('express');
const request = require('supertest');
const { StatsService, calcCompletionRate } = require('../../../src/services/stats.service');
const { PrismaStatsRepository } = require('../../../src/repositories/prisma/PrismaStatsRepository');
const { createStatsController } = require('../../../src/controllers/stats.controller');
const { createStatsRoutes } = require('../../../src/routes/stats.routes');
const { AppError, errorHandler } = require('../../../src/middlewares/errorHandler');
const { requireRole } = require('../../../src/middlewares/authMiddleware');

describe('Stats v1 module — Dashboard, Period & Voluntary (FR-17, FR-18)', () => {
  function createMockRepo() {
    return {
      getDashboardAggregates: jest.fn(),
      getPeriodStats: jest.fn(),
      getVoluntaryStats: jest.fn(),
      findDebtors: jest.fn(),
    };
  }

  describe('StatsService', () => {
    test('calcCompletionRate guards against zero division and rounds to 1 decimal', () => {
      expect(calcCompletionRate(0, 0)).toBe(0);
      expect(calcCompletionRate(500000, 1000000)).toBe(50);
      expect(calcCompletionRate(1, 3)).toBe(33.3);
    });

    test('getDashboardStats computes apartment, financial and latestPeriod KPIs cleanly', async () => {
      const mockRepo = createMockRepo();
      mockRepo.getDashboardAggregates.mockResolvedValueOnce({
        apartmentGroups: [
          { status: 'OCCUPIED', _count: { id: 18 } },
          { status: 'VACANT', _count: { id: 6 } },
        ],
        activeHouseholds: 18,
        activeResidents: 62,
        activeVehicles: 25,
        invoiceAggregate: { _sum: { totalAmount: 20000000, paidAmount: 15000000 } },
        voluntaryPaymentAggregate: { _sum: { amount: 4500000 } },
        latestPeriod: { id: 'p-12', code: '2026-12', name: 'Tháng 12/2026', year: 2026, month: 12 },
        latestPeriodAggregate: { _sum: { totalAmount: 10000000, paidAmount: 8000000 } },
      });

      const service = new StatsService({ statsRepository: mockRepo });
      const data = await service.getDashboardStats();

      expect(data).toEqual({
        totalApartments: 24,
        occupiedApartments: 18,
        vacantApartments: 6,
        activeHouseholds: 18,
        activeResidents: 62,
        activeVehicles: 25,
        totalDue: 20000000,
        totalCollected: 15000000,
        totalOutstanding: 5000000,
        completionRate: 80,
        latestPeriod: {
          id: 'p-12',
          code: '2026-12',
          name: 'Tháng 12/2026',
          year: 2026,
          month: 12,
          totalDue: 10000000,
          totalCollected: 8000000,
          totalOutstanding: 2000000,
          completionRate: 80,
        },
        voluntaryTotal: 4500000,
      });
    });

    test('getDashboardStats handles empty DB without crashing', async () => {
      const mockRepo = createMockRepo();
      mockRepo.getDashboardAggregates.mockResolvedValueOnce({
        apartmentGroups: [],
        activeHouseholds: 0,
        activeResidents: 0,
        activeVehicles: 0,
        invoiceAggregate: { _sum: { totalAmount: null, paidAmount: null } },
        voluntaryPaymentAggregate: { _sum: { amount: null } },
        latestPeriod: null,
        latestPeriodAggregate: { _sum: { totalAmount: 0, paidAmount: 0 } },
      });

      const service = new StatsService({ statsRepository: mockRepo });
      const data = await service.getDashboardStats();

      expect(data.totalApartments).toBe(0);
      expect(data.totalDue).toBe(0);
      expect(data.completionRate).toBe(0);
      expect(data.latestPeriod).toBeNull();
      expect(data.voluntaryTotal).toBe(0);
    });

    test('getStatsByPeriod aggregates invoices per billing period', async () => {
      const mockRepo = createMockRepo();
      mockRepo.getPeriodStats.mockResolvedValueOnce([
        {
          id: 'p-1',
          code: '2026-11',
          name: 'Tháng 11/2026',
          year: 2026,
          month: 11,
          status: 'CLOSED',
          dueDate: '2026-11-30',
          invoices: [
            { totalAmount: 1000000, paidAmount: 1000000, status: 'PAID' },
            { totalAmount: 1000000, paidAmount: 500000, status: 'PARTIAL' },
          ],
        },
      ]);

      const service = new StatsService({ statsRepository: mockRepo });
      const result = await service.getStatsByPeriod({ year: 2026 });

      expect(mockRepo.getPeriodStats).toHaveBeenCalledWith({ year: 2026 });
      expect(result.periods).toEqual([
        {
          billingPeriodId: 'p-1',
          code: '2026-11',
          name: 'Tháng 11/2026',
          year: 2026,
          month: 11,
          status: 'CLOSED',
          dueDate: '2026-11-30',
          invoiceCount: 2,
          paidInvoiceCount: 1,
          totalDue: 2000000,
          totalCollected: 1500000,
          totalOutstanding: 500000,
          completionRate: 75,
        },
      ]);
    });

    test('getVoluntaryStats counts distinct participating households and keeps 0-contribution campaigns', async () => {
      const mockRepo = createMockRepo();
      mockRepo.getVoluntaryStats.mockResolvedValueOnce({
        feeTypes: [
          { id: 'f1', code: 'POOR', name: 'Quỹ vì người nghèo', isActive: true, description: null },
          { id: 'f2', code: 'SEA', name: 'Quỹ biển đảo', isActive: true, description: null },
        ],
        payments: [
          { feeTypeId: 'f1', householdId: 'h1', amount: 200000 },
          { feeTypeId: 'f1', householdId: 'h1', amount: 300000 },
          { feeTypeId: 'f1', householdId: 'h2', amount: 500000 },
        ],
      });

      const service = new StatsService({ statsRepository: mockRepo });
      const result = await service.getVoluntaryStats({});

      expect(result.totalAmount).toBe(1000000);
      expect(result.totalContributions).toBe(3);
      expect(result.campaigns).toEqual([
        {
          feeTypeId: 'f1',
          code: 'POOR',
          name: 'Quỹ vì người nghèo',
          isActive: true,
          description: null,
          totalAmount: 1000000,
          contributionCount: 3,
          participatingHouseholds: 2,
        },
        {
          feeTypeId: 'f2',
          code: 'SEA',
          name: 'Quỹ biển đảo',
          isActive: true,
          description: null,
          totalAmount: 0,
          contributionCount: 0,
          participatingHouseholds: 0,
        },
      ]);
    });
  });

  describe('PrismaStatsRepository', () => {
    test('getDashboardAggregates filters COMPLETED voluntary payments only', async () => {
      const mockPrisma = {
        apartment: { groupBy: jest.fn().mockResolvedValueOnce([]) },
        household: { count: jest.fn().mockResolvedValueOnce(0) },
        resident: { count: jest.fn().mockResolvedValueOnce(0) },
        vehicle: { count: jest.fn().mockResolvedValueOnce(0) },
        invoice: {
          aggregate: jest.fn().mockResolvedValue({ _sum: { totalAmount: 0, paidAmount: 0 } }),
        },
        payment: {
          aggregate: jest.fn().mockResolvedValueOnce({ _sum: { amount: 0 } }),
        },
        billingPeriod: {
          findFirst: jest.fn().mockResolvedValueOnce(null),
        },
      };

      const repo = new PrismaStatsRepository(mockPrisma);
      await repo.getDashboardAggregates();

      expect(mockPrisma.payment.aggregate).toHaveBeenCalledWith({
        where: {
          status: 'COMPLETED',
          invoiceId: null,
          feeTypeId: { not: null },
        },
        _sum: { amount: true },
      });
    });
  });

  describe('Stats Routes RBAC', () => {
    function buildApp({ role = 'ACCOUNTANT', authenticated = true, mockRepo = createMockRepo() }) {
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

    test('enforces auth (401), allows STAFF on /dashboard, forbids STAFF on /by-period and /voluntary', async () => {
      const mockRepo = createMockRepo();
      mockRepo.getDashboardAggregates.mockResolvedValue({
        apartmentGroups: [],
        activeHouseholds: 0,
        activeResidents: 0,
        activeVehicles: 0,
        invoiceAggregate: { _sum: { totalAmount: 0, paidAmount: 0 } },
        voluntaryPaymentAggregate: { _sum: { amount: 0 } },
        latestPeriod: null,
        latestPeriodAggregate: { _sum: { totalAmount: 0, paidAmount: 0 } },
      });
      mockRepo.getPeriodStats.mockResolvedValue([]);
      mockRepo.getVoluntaryStats.mockResolvedValue({ feeTypes: [], payments: [] });

      expect(
        (await request(buildApp({ authenticated: false, mockRepo })).get('/api/stats/dashboard'))
          .status
      ).toBe(401);

      const staffApp = buildApp({ role: 'STAFF', mockRepo });
      expect((await request(staffApp).get('/api/stats/dashboard')).status).toBe(200);
      expect((await request(staffApp).get('/api/stats/by-period')).status).toBe(403);
      expect((await request(staffApp).get('/api/stats/voluntary')).status).toBe(403);

      const accountantApp = buildApp({ role: 'ACCOUNTANT', mockRepo });
      expect((await request(accountantApp).get('/api/stats/by-period?year=2026')).status).toBe(200);
      expect((await request(accountantApp).get('/api/stats/voluntary')).status).toBe(200);
    });
  });
});
