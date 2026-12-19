const express = require('express');
const request = require('supertest');
const { HouseholdService } = require('../../../src/services/household.service');
const {
  PrismaHouseholdRepository,
} = require('../../../src/repositories/prisma/PrismaHouseholdRepository');
const { createHouseholdController } = require('../../../src/controllers/household.controller');
const { createHouseholdRoutes } = require('../../../src/routes/household.routes');
const { changeHeadBodySchema } = require('../../../src/validators/household.validator');
const { DOMAIN_EVENTS } = require('../../../src/events/eventTypes');
const { errorHandler } = require('../../../src/middlewares/errorHandler');
const { requireRole } = require('../../../src/middlewares/authMiddleware');

describe('Household Change Head (FR-08)', () => {
  const householdId = '11111111-1111-4111-8111-111111111111';
  const oldHeadId = '22222222-2222-4222-8222-222222222222';
  const newHeadId = '33333333-3333-4333-8333-333333333333';
  const inactiveMemberId = '44444444-4444-4444-8444-444444444444';
  const outsiderId = '55555555-5555-4555-8555-555555555555';

  function createHouseholdFixture(overrides = {}) {
    return {
      id: householdId,
      householdCode: 'HK-601',
      status: 'ACTIVE',
      headResidentId: oldHeadId,
      residents: [
        { id: oldHeadId, isActive: true, fullName: 'Chủ cũ' },
        { id: newHeadId, isActive: true, fullName: 'Chủ mới' },
        { id: inactiveMemberId, isActive: false, fullName: 'Đã chuyển đi' },
      ],
      ...overrides,
    };
  }

  function createMockDeps() {
    return {
      householdRepository: {
        findById: jest.fn(),
        changeHeadTransaction: jest.fn(),
      },
      apartmentRepository: {},
      eventBus: {
        publish: jest.fn().mockResolvedValue({}),
      },
    };
  }

  describe('changeHeadBodySchema', () => {
    test('rejects invalid UUID and "Chủ hộ" relationship value', () => {
      expect(() => changeHeadBodySchema.parse({ newHeadResidentId: 'not-uuid' })).toThrow();
      expect(() =>
        changeHeadBodySchema.parse({
          newHeadResidentId: newHeadId,
          relationships: [{ residentId: oldHeadId, relationshipToHead: 'Chủ hộ' }],
        })
      ).toThrow();
    });
  });

  describe('HouseholdService.changeHouseholdHead', () => {
    test('changes head successfully and publishes RESIDENCY_CHANGED event', async () => {
      const deps = createMockDeps();
      deps.householdRepository.findById.mockResolvedValueOnce(createHouseholdFixture());
      deps.householdRepository.changeHeadTransaction.mockResolvedValueOnce({
        id: householdId,
        headResidentId: newHeadId,
      });

      const service = new HouseholdService(deps);
      const result = await service.changeHouseholdHead(
        householdId,
        {
          newHeadResidentId: newHeadId,
          relationships: [{ residentId: oldHeadId, relationshipToHead: 'Bố' }],
        },
        'admin-1'
      );

      expect(deps.householdRepository.changeHeadTransaction).toHaveBeenCalledWith({
        householdId,
        newHeadResidentId: newHeadId,
        activeMemberIds: [oldHeadId, newHeadId],
        relationships: [{ residentId: oldHeadId, relationshipToHead: 'Bố' }],
        changeDate: expect.any(Date),
        recordedById: 'admin-1',
      });
      expect(deps.eventBus.publish).toHaveBeenCalledWith(
        DOMAIN_EVENTS.RESIDENCY_CHANGED,
        'Household',
        {
          changeType: 'CHANGE_HEAD',
          previousHeadResidentId: oldHeadId,
          newHeadResidentId: newHeadId,
        },
        { entityId: householdId, actorUserId: 'admin-1' }
      );
      expect(result.household.headResidentId).toBe(newHeadId);
    });

    test('handles 404, 409 MOVED_OUT, 400 invalid relationships, 400 non-member and 409 same head', async () => {
      const deps = createMockDeps();
      const service = new HouseholdService(deps);

      deps.householdRepository.findById.mockResolvedValueOnce(null);
      await expect(
        service.changeHouseholdHead(householdId, { newHeadResidentId: newHeadId })
      ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });

      deps.householdRepository.findById.mockResolvedValueOnce(
        createHouseholdFixture({ status: 'MOVED_OUT' })
      );
      await expect(
        service.changeHouseholdHead(householdId, { newHeadResidentId: newHeadId })
      ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });

      deps.householdRepository.findById.mockResolvedValueOnce(createHouseholdFixture());
      await expect(
        service.changeHouseholdHead(householdId, {
          newHeadResidentId: newHeadId,
          relationships: [{ residentId: outsiderId, relationshipToHead: 'Con' }],
        })
      ).rejects.toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR' });

      deps.householdRepository.findById.mockResolvedValueOnce(createHouseholdFixture());
      await expect(
        service.changeHouseholdHead(householdId, { newHeadResidentId: inactiveMemberId })
      ).rejects.toMatchObject({ statusCode: 400, code: 'INVALID_REFERENCE' });

      deps.householdRepository.findById.mockResolvedValueOnce(createHouseholdFixture());
      await expect(
        service.changeHouseholdHead(householdId, { newHeadResidentId: oldHeadId })
      ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });
    });
  });

  describe('PrismaHouseholdRepository.changeHeadTransaction', () => {
    test('updates headResidentId, member relationships and logs CHANGE_HEAD history', async () => {
      const changeDate = new Date('2026-06-15');
      const tx = {
        household: {
          update: jest.fn().mockResolvedValueOnce({ id: householdId, headResidentId: newHeadId }),
          findUnique: jest
            .fn()
            .mockResolvedValueOnce({ id: householdId, headResidentId: newHeadId }),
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

      const updated = await repo.changeHeadTransaction({
        householdId,
        newHeadResidentId: newHeadId,
        activeMemberIds: [oldHeadId, newHeadId],
        relationships: [{ residentId: oldHeadId, relationshipToHead: 'Mẹ' }],
        changeDate,
        recordedById: 'admin-1',
      });

      expect(tx.household.update).toHaveBeenCalledWith({
        where: { id: householdId },
        data: { headResidentId: newHeadId },
      });
      expect(tx.resident.update).toHaveBeenNthCalledWith(1, {
        where: { id: oldHeadId },
        data: { relationshipToHead: 'Mẹ' },
      });
      expect(tx.resident.update).toHaveBeenNthCalledWith(2, {
        where: { id: newHeadId },
        data: { relationshipToHead: 'Chủ hộ' },
      });
      expect(tx.residentHistory.create).toHaveBeenCalledWith({
        data: {
          residentId: newHeadId,
          householdId,
          changeType: 'CHANGE_HEAD',
          changeDate,
          note: 'Thay đổi chủ hộ',
          recordedById: 'admin-1',
        },
      });
      expect(updated.headResidentId).toBe(newHeadId);
    });
  });

  describe('PATCH /api/households/:id/change-head RBAC', () => {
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

    test('forbids ACCOUNTANT (403) and succeeds for ADMIN (200)', async () => {
      const deps = createMockDeps();
      deps.householdRepository.findById.mockResolvedValue(createHouseholdFixture());
      deps.householdRepository.changeHeadTransaction.mockResolvedValue({
        id: householdId,
        headResidentId: newHeadId,
      });

      const res403 = await request(buildApp('ACCOUNTANT', deps))
        .patch(`/api/households/${householdId}/change-head`)
        .send({ newHeadResidentId: newHeadId });
      expect(res403.status).toBe(403);

      const res200 = await request(buildApp('ADMIN', deps))
        .patch(`/api/households/${householdId}/change-head`)
        .send({ newHeadResidentId: newHeadId });
      expect(res200.status).toBe(200);
      expect(res200.body.data.household.headResidentId).toBe(newHeadId);
    });
  });
});
