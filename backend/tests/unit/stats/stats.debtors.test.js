const express = require('express');
const request = require('supertest');
const {
  statsByPeriodQuerySchema,
  voluntaryStatsQuerySchema,
  debtorsQuerySchema,
} = require('../../../src/validators/stats.validator');
const { StatsService } = require('../../../src/services/stats.service');
const { PrismaStatsRepository } = require('../../../src/repositories/prisma/PrismaStatsRepository');
const { createStatsController } = require('../../../src/controllers/stats.controller');
const { createStatsRoutes } = require('../../../src/routes/stats.routes');
const { errorHandler } = require('../../../src/middlewares/errorHandler');
const { requireRole } = require('../../../src/middlewares/authMiddleware');

describe('Stats Debtors Lookup & Validators (FR-19)', () => {
  const periodId = '11111111-1111-4111-8111-111111111111';

  describe('Validators', () => {
    test('statsByPeriodQuerySchema coerces year and rejects out-of-range values', () => {
      expect(statsByPeriodQuerySchema.parse({ year: '2026' })).toEqual({ year: 2026 });
      expect(statsByPeriodQuerySchema.parse({ year: '' })).toEqual({ year: undefined });
      expect(() => statsByPeriodQuerySchema.parse({ year: '1999' })).toThrow();
    });

    test('voluntaryStatsQuerySchema rejects to earlier than from', () => {
      expect(() =>
        voluntaryStatsQuerySchema.parse({
          from: '2026-12-01',
          to: '2026-11-01',
        })
      ).toThrow();
    });

    test('debtorsQuerySchema only allows UNPAID or PARTIAL status', () => {
      const parsed = debtorsQuerySchema.parse({
        page: '2',
        limit: '10',
        billingPeriodId: periodId,
        floor: '6',
        status: 'PARTIAL',
        search: '  HK-601 ',
      });
      expect(parsed).toEqual({
        page: 2,
        limit: 10,
        billingPeriodId: periodId,
        floor: 6,
        status: 'PARTIAL',
        search: 'HK-601',
      });
      expect(() => debtorsQuerySchema.parse({ status: 'PAID' })).toThrow();
    });
  });

  describe('StatsService.getDebtors', () => {
    test('computes remainingAmount and pagination meta accurately', async () => {
      const mockRepo = {
        findDebtors: jest.fn().mockResolvedValueOnce({
          items: [
            {
              id: 'inv-1',
              invoiceCode: 'HD-001',
              totalAmount: 1500000,
              paidAmount: 500000,
              status: 'PARTIAL',
            },
            {
              id: 'inv-2',
              invoiceCode: 'HD-002',
              totalAmount: 1000000,
              paidAmount: 0,
              status: 'UNPAID',
            },
          ],
          total: 22,
        }),
      };

      const service = new StatsService({ statsRepository: mockRepo });
      const result = await service.getDebtors({ page: 2, limit: 10, search: ' HD ' });

      expect(mockRepo.findDebtors).toHaveBeenCalledWith({ page: 2, limit: 10, search: 'HD' });
      expect(result.items[0].remainingAmount).toBe(1000000);
      expect(result.items[1].remainingAmount).toBe(1000000);
      expect(result.meta).toEqual({ total: 22, page: 2, limit: 10, totalPages: 3 });
    });
  });

  describe('PrismaStatsRepository.findDebtors', () => {
    test('defaults status to UNPAID/PARTIAL and applies floor & search filters', async () => {
      const mockPrisma = {
        invoice: {
          findMany: jest.fn().mockResolvedValueOnce([]),
          count: jest.fn().mockResolvedValueOnce(0),
        },
      };

      const repo = new PrismaStatsRepository(mockPrisma);
      await repo.findDebtors({
        page: 1,
        limit: 20,
        billingPeriodId: periodId,
        floor: 6,
        search: '601',
      });

      expect(mockPrisma.invoice.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: { in: ['UNPAID', 'PARTIAL'] },
            billingPeriodId: periodId,
            household: { apartment: { floor: 6 } },
            OR: [
              { invoiceCode: { contains: '601', mode: 'insensitive' } },
              { household: { householdCode: { contains: '601', mode: 'insensitive' } } },
              { household: { apartment: { code: { contains: '601', mode: 'insensitive' } } } },
              {
                household: { headResident: { fullName: { contains: '601', mode: 'insensitive' } } },
              },
            ],
          },
          skip: 0,
          take: 20,
        })
      );
    });
  });

  describe('GET /api/stats/debtors route', () => {
    test('returns 200 with remainingAmount and meta for STAFF and rejects invalid status with 400', async () => {
      const mockRepo = {
        findDebtors: jest.fn().mockResolvedValue({
          items: [{ id: 'inv-1', totalAmount: 900000, paidAmount: 300000, status: 'PARTIAL' }],
          total: 1,
        }),
      };

      const app = express();
      app.use(
        '/api/stats',
        createStatsRoutes({
          statsController: createStatsController(new StatsService({ statsRepository: mockRepo })),
          authenticate: (req, _res, next) => {
            req.user = { sub: 'u1', role: 'STAFF' };
            next();
          },
          verifyActiveUser: (_req, _res, next) => next(),
          requireRole,
        })
      );
      app.use(errorHandler);

      const res200 = await request(app).get('/api/stats/debtors?floor=6');
      expect(res200.status).toBe(200);
      expect(res200.body.data[0].remainingAmount).toBe(600000);
      expect(res200.body.meta).toEqual({ total: 1, page: 1, limit: 20, totalPages: 1 });

      const res400 = await request(app).get('/api/stats/debtors?status=PAID');
      expect(res400.status).toBe(400);
      expect(res400.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
