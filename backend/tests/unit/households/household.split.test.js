const express = require('express');
const request = require('supertest');
const { HouseholdService } = require('../../../src/services/household.service');
const {
  PrismaHouseholdRepository,
} = require('../../../src/repositories/prisma/PrismaHouseholdRepository');
const { createHouseholdController } = require('../../../src/controllers/household.controller');
const { createHouseholdRoutes } = require('../../../src/routes/household.routes');
const { splitHouseholdBodySchema } = require('../../../src/validators/household.validator');
const { DOMAIN_EVENTS } = require('../../../src/events/eventTypes');
const { AppError, errorHandler } = require('../../../src/middlewares/errorHandler');
const { requireRole } = require('../../../src/middlewares/authMiddleware');

describe('Household Split (FR-07)', () => {
  const sourceId = '11111111-1111-4111-8111-111111111111';
  const newHouseholdId = '22222222-2222-4222-8222-222222222222';
  const targetApartmentId = '33333333-3333-4333-8333-333333333333';
  const headId = '44444444-4444-4444-8444-444444444444';
  const memberAId = '55555555-5555-4555-8555-555555555555';
  const memberBId = '66666666-6666-4666-8666-666666666666';
  const outsiderId = '77777777-7777-4777-8777-777777777777';

  function createSourceHousehold(overrides = {}) {
    return {
      id: sourceId,
      householdCode: 'HK-601',
      status: 'ACTIVE',
      headResidentId: headId,
      residents: [
        { id: headId, isActive: true, fullName: 'Chủ hộ cũ' },
        { id: memberAId, isActive: true, fullName: 'Thành viên A' },
        { id: memberBId, isActive: true, fullName: 'Thành viên B' },
      ],
      ...overrides,
    };
  }

  function createMockDeps() {
    return {
      householdRepository: {
        findById: jest.fn(),
        findByCode: jest.fn(),
        splitHouseholdTransaction: jest.fn(),
      },
      apartmentRepository: {
        findById: jest.fn(),
      },
      eventBus: {
        publish: jest.fn().mockResolvedValue({}),
      },
    };
  }

  describe('splitHouseholdBodySchema', () => {
    test('normalizes householdCode and accepts valid payload with relationships', () => {
      const parsed = splitHouseholdBodySchema.parse({
        householdCode: '  hk-602 ',
        apartmentId: targetApartmentId,
        residentIds: [memberAId, memberBId],
        newHeadResidentId: memberAId,
        splitDate: '2026-06-01',
        relationships: [{ residentId: memberBId, relationshipToHead: 'Vợ' }],
      });

      expect(parsed.householdCode).toBe('HK-602');
      expect(parsed.splitDate).toBeInstanceOf(Date);
    });

    test('rejects duplicate residentIds, newHead outside list, "Chủ hộ" relationship and outside relationships', () => {
      expect(() =>
        splitHouseholdBodySchema.parse({
          householdCode: 'HK-602',
          apartmentId: targetApartmentId,
          residentIds: [memberAId, memberAId],
          newHeadResidentId: memberAId,
          splitDate: '2026-06-01',
        })
      ).toThrow();

      expect(() =>
        splitHouseholdBodySchema.parse({
          householdCode: 'HK-602',
          apartmentId: targetApartmentId,
          residentIds: [memberAId],
          newHeadResidentId: memberBId,
          splitDate: '2026-06-01',
        })
      ).toThrow();

      expect(() =>
        splitHouseholdBodySchema.parse({
          householdCode: 'HK-602',
          apartmentId: targetApartmentId,
          residentIds: [memberAId, memberBId],
          newHeadResidentId: memberAId,
          splitDate: '2026-06-01',
          relationships: [{ residentId: memberBId, relationshipToHead: 'Chủ hộ' }],
        })
      ).toThrow();

      expect(() =>
        splitHouseholdBodySchema.parse({
          householdCode: 'HK-602',
          apartmentId: targetApartmentId,
          residentIds: [memberAId],
          newHeadResidentId: memberAId,
          splitDate: '2026-06-01',
          relationships: [{ residentId: memberBId, relationshipToHead: 'Con' }],
        })
      ).toThrow();
    });
  });

  describe('HouseholdService.splitHousehold', () => {
    const validPayload = {
      householdCode: 'hk-602',
      apartmentId: targetApartmentId,
      residentIds: [memberAId, memberBId],
      newHeadResidentId: memberAId,
      splitDate: new Date('2026-06-01'),
      relationships: [{ residentId: memberBId, relationshipToHead: 'Vợ' }],
    };

    test('splits household successfully and publishes HOUSEHOLD_SPLIT event', async () => {
      const deps = createMockDeps();
      deps.householdRepository.findById.mockResolvedValueOnce(createSourceHousehold());
      deps.apartmentRepository.findById.mockResolvedValueOnce({ id: targetApartmentId });
      deps.householdRepository.findByCode.mockResolvedValueOnce(null);
      deps.householdRepository.splitHouseholdTransaction.mockResolvedValueOnce({
        sourceHousehold: { id: sourceId, householdCode: 'HK-601' },
        newHousehold: { id: newHouseholdId, householdCode: 'HK-602' },
      });

      const service = new HouseholdService(deps);
      const result = await service.splitHousehold(sourceId, validPayload, 'staff-1');

      expect(deps.householdRepository.splitHouseholdTransaction).toHaveBeenCalledWith({
        sourceHouseholdId: sourceId,
        sourceHouseholdCode: 'HK-601',
        householdCode: 'HK-602',
        apartmentId: targetApartmentId,
        residentIds: [memberAId, memberBId],
        newHeadResidentId: memberAId,
        splitDate: validPayload.splitDate,
        relationships: validPayload.relationships,
        recordedById: 'staff-1',
      });
      expect(deps.eventBus.publish).toHaveBeenCalledWith(
        DOMAIN_EVENTS.HOUSEHOLD_SPLIT,
        'Household',
        {
          newHouseholdId,
          newHouseholdCode: 'HK-602',
          residentCount: 2,
        },
        { entityId: sourceId, actorUserId: 'staff-1' }
      );
      expect(result.newHousehold.householdCode).toBe('HK-602');
    });

    test('handles 404, 409 MOVED_OUT, 400 non-member, 409 current head, 400 missing apt and 409 duplicate code', async () => {
      const deps = createMockDeps();
      const service = new HouseholdService(deps);

      deps.householdRepository.findById.mockResolvedValueOnce(null);
      await expect(service.splitHousehold(sourceId, validPayload)).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
      });

      deps.householdRepository.findById.mockResolvedValueOnce(
        createSourceHousehold({ status: 'MOVED_OUT' })
      );
      await expect(service.splitHousehold(sourceId, validPayload)).rejects.toMatchObject({
        statusCode: 409,
        code: 'CONFLICT',
      });

      deps.householdRepository.findById.mockResolvedValueOnce(createSourceHousehold());
      await expect(
        service.splitHousehold(sourceId, {
          ...validPayload,
          residentIds: [outsiderId],
          newHeadResidentId: outsiderId,
        })
      ).rejects.toMatchObject({ statusCode: 400, code: 'INVALID_REFERENCE' });

      deps.householdRepository.findById.mockResolvedValueOnce(createSourceHousehold());
      await expect(
        service.splitHousehold(sourceId, {
          ...validPayload,
          residentIds: [headId],
          newHeadResidentId: headId,
        })
      ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });

      deps.householdRepository.findById.mockResolvedValueOnce(createSourceHousehold());
      deps.apartmentRepository.findById.mockResolvedValueOnce(null);
      await expect(service.splitHousehold(sourceId, validPayload)).rejects.toMatchObject({
        statusCode: 400,
        code: 'INVALID_REFERENCE',
      });

      deps.householdRepository.findById.mockResolvedValueOnce(createSourceHousehold());
      deps.apartmentRepository.findById.mockResolvedValueOnce({ id: targetApartmentId });
      deps.householdRepository.findByCode.mockResolvedValueOnce({ id: newHouseholdId });
      await expect(service.splitHousehold(sourceId, validPayload)).rejects.toMatchObject({
        statusCode: 409,
        code: 'DUPLICATE_ENTRY',
      });
    });
  });

  describe('PrismaHouseholdRepository.splitHouseholdTransaction', () => {
    test('creates new household, marks apartment OCCUPIED, moves residents, logs SPLIT history and sets head', async () => {
      const splitDate = new Date('2026-06-01');
      const tx = {
        household: {
          create: jest.fn().mockResolvedValueOnce({ id: newHouseholdId }),
          update: jest
            .fn()
            .mockResolvedValueOnce({ id: newHouseholdId, headResidentId: memberAId }),
          findUnique: jest
            .fn()
            .mockResolvedValueOnce({ id: sourceId, householdCode: 'HK-601' })
            .mockResolvedValueOnce({ id: newHouseholdId, householdCode: 'HK-602' }),
        },
        apartment: {
          update: jest.fn().mockResolvedValueOnce({}),
        },
        resident: {
          update: jest.fn().mockResolvedValue({}),
        },
        residentHistory: {
          create: jest.fn().mockResolvedValue({}),
        },
      };

      const repo = new PrismaHouseholdRepository({
        $transaction: jest.fn((cb) => cb(tx)),
      });

      const result = await repo.splitHouseholdTransaction({
        sourceHouseholdId: sourceId,
        sourceHouseholdCode: 'HK-601',
        householdCode: 'HK-602',
        apartmentId: targetApartmentId,
        residentIds: [memberAId, memberBId],
        newHeadResidentId: memberAId,
        splitDate,
        relationships: [],
        recordedById: 'staff-1',
      });

      expect(tx.apartment.update).toHaveBeenCalledWith({
        where: { id: targetApartmentId },
        data: { status: 'OCCUPIED' },
      });
      expect(tx.resident.update).toHaveBeenNthCalledWith(1, {
        where: { id: memberAId },
        data: { householdId: newHouseholdId, relationshipToHead: 'Chủ hộ' },
      });
      expect(tx.resident.update).toHaveBeenNthCalledWith(2, {
        where: { id: memberBId },
        data: { householdId: newHouseholdId, relationshipToHead: 'Thành viên' },
      });
      expect(tx.residentHistory.create).toHaveBeenCalledTimes(2);
      expect(tx.residentHistory.create).toHaveBeenCalledWith({
        data: {
          residentId: memberAId,
          householdId: newHouseholdId,
          changeType: 'SPLIT',
          changeDate: splitDate,
          note: 'Tách từ hộ HK-601',
          recordedById: 'staff-1',
        },
      });
      expect(tx.household.update).toHaveBeenCalledWith({
        where: { id: newHouseholdId },
        data: { headResidentId: memberAId },
      });
      expect(result.newHousehold.householdCode).toBe('HK-602');
    });
  });

  describe('POST /api/households/:id/split RBAC', () => {
    function buildApp(role, deps) {
      const app = express();
      app.use(express.json());
      app.use(
        '/api/households',
        createHouseholdRoutes({
          householdController: createHouseholdController(new HouseholdService(deps)),
          authenticate: (req, _res, next) => {
            req.user = { sub: 'actor-1', role };
            next();
          },
          verifyActiveUser: (_req, _res, next) => next(),
          requireRole,
        })
      );
      app.use(errorHandler);
      return app;
    }

    test('forbids ACCOUNTANT (403) and succeeds for STAFF (201)', async () => {
      const deps = createMockDeps();
      deps.householdRepository.findById.mockResolvedValue(createSourceHousehold());
      deps.apartmentRepository.findById.mockResolvedValue({ id: targetApartmentId });
      deps.householdRepository.findByCode.mockResolvedValue(null);
      deps.householdRepository.splitHouseholdTransaction.mockResolvedValue({
        sourceHousehold: { id: sourceId, householdCode: 'HK-601' },
        newHousehold: { id: newHouseholdId, householdCode: 'HK-602' },
      });

      const body = {
        householdCode: 'HK-602',
        apartmentId: targetApartmentId,
        residentIds: [memberAId],
        newHeadResidentId: memberAId,
        splitDate: '2026-06-01',
      };

      const res403 = await request(buildApp('ACCOUNTANT', deps))
        .post(`/api/households/${sourceId}/split`)
        .send(body);
      expect(res403.status).toBe(403);

      const res201 = await request(buildApp('STAFF', deps))
        .post(`/api/households/${sourceId}/split`)
        .send(body);
      expect(res201.status).toBe(201);
      expect(res201.body.data.newHousehold.householdCode).toBe('HK-602');
      expect(res201.body.data.sourceHousehold.householdCode).toBe('HK-601');
    });

    test('returns 401 when unauthenticated', async () => {
      const app = express();
      app.use(express.json());
      app.use(
        '/api/households',
        createHouseholdRoutes({
          householdController: createHouseholdController(new HouseholdService(createMockDeps())),
          authenticate: (_req, _res, next) =>
            next(new AppError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập')),
          verifyActiveUser: (_req, _res, next) => next(),
          requireRole,
        })
      );
      app.use(errorHandler);

      const res = await request(app).post(`/api/households/${sourceId}/split`).send({});
      expect(res.status).toBe(401);
    });
  });
});
