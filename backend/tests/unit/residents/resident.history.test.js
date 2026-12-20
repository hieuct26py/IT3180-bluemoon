const express = require('express');
const request = require('supertest');
const { listResidentHistoryQuerySchema } = require('../../../src/validators/resident.validator');
const { ResidentService } = require('../../../src/services/resident.service');
const {
  PrismaResidentRepository,
} = require('../../../src/repositories/prisma/PrismaResidentRepository');
const { createResidentController } = require('../../../src/controllers/resident.controller');
const { createResidentRoutes } = require('../../../src/routes/resident.routes');
const { errorHandler } = require('../../../src/middlewares/errorHandler');
const { requireRole } = require('../../../src/middlewares/authMiddleware');

describe('Resident History module (GET /api/residents/history)', () => {
  const residentId = '11111111-1111-4111-8111-111111111111';
  const householdId = '22222222-2222-4222-8222-222222222222';

  describe('listResidentHistoryQuerySchema', () => {
    test('parses valid filters and rejects to < from or invalid changeType', () => {
      const parsed = listResidentHistoryQuerySchema.parse({
        page: '1',
        limit: '10',
        residentId,
        householdId,
        changeType: 'SPLIT',
        from: '2026-01-01',
        to: '2026-12-31',
      });
      expect(parsed.changeType).toBe('SPLIT');
      expect(parsed.from).toBeInstanceOf(Date);
      expect(parsed.to).toBeInstanceOf(Date);

      expect(() =>
        listResidentHistoryQuerySchema.parse({
          from: '2026-12-31',
          to: '2026-01-01',
        })
      ).toThrow();

      expect(() => listResidentHistoryQuerySchema.parse({ changeType: 'INVALID' })).toThrow();
    });
  });

  describe('PrismaResidentRepository.findHistories', () => {
    test('builds date range, filter clauses and orders by changeDate desc', async () => {
      const mockPrisma = {
        residentHistory: {
          findMany: jest.fn().mockResolvedValueOnce([{ id: 'h1', changeType: 'SPLIT' }]),
          count: jest.fn().mockResolvedValueOnce(1),
        },
      };

      const from = new Date('2026-01-01');
      const to = new Date('2026-06-30');
      const repo = new PrismaResidentRepository(mockPrisma);
      const result = await repo.findHistories({
        page: 1,
        limit: 20,
        residentId,
        householdId,
        changeType: 'SPLIT',
        from,
        to,
      });

      expect(mockPrisma.residentHistory.findMany).toHaveBeenCalledWith({
        where: {
          residentId,
          householdId,
          changeType: 'SPLIT',
          changeDate: { gte: from, lte: to },
        },
        select: expect.any(Object),
        orderBy: [{ changeDate: 'desc' }, { createdAt: 'desc' }],
        skip: 0,
        take: 20,
      });
      expect(result).toEqual({
        items: [{ id: 'h1', changeType: 'SPLIT' }],
        total: 1,
      });
    });
  });

  describe('GET /api/residents/history route ordering', () => {
    test('matches static /history path instead of treating it as /:id and returns paginated list', async () => {
      const mockResidentRepo = {
        findHistories: jest.fn().mockResolvedValueOnce({
          items: [
            {
              id: 'h1',
              changeType: 'CHANGE_HEAD',
              changeDate: '2026-06-01T00:00:00.000Z',
              note: 'Thay đổi chủ hộ',
            },
          ],
          total: 1,
        }),
      };

      const service = new ResidentService({
        residentRepository: mockResidentRepo,
        householdRepository: {},
        eventBus: { publish: jest.fn() },
      });

      const app = express();
      app.use(express.json());
      app.use(
        '/api/residents',
        createResidentRoutes({
          residentController: createResidentController(service),
          authenticate: (req, _res, next) => {
            req.user = { sub: 'u1', role: 'ACCOUNTANT' };
            next();
          },
          verifyActiveUser: (_req, _res, next) => next(),
          requireRole,
        })
      );
      app.use(errorHandler);

      const res = await request(app).get('/api/residents/history?changeType=CHANGE_HEAD');
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.meta).toEqual({ total: 1, page: 1, limit: 20, totalPages: 1 });
    });
  });
});
