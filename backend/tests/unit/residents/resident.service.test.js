const express = require('express');
const request = require('supertest');
const {
  listResidentsQuerySchema,
  createResidentBodySchema,
  updateResidentBodySchema,
  deleteResidentQuerySchema,
} = require('../../../src/validators/resident.validator');
const { ResidentService } = require('../../../src/services/resident.service');
const {
  PrismaResidentRepository,
  formatResident,
} = require('../../../src/repositories/prisma/PrismaResidentRepository');
const { createResidentController } = require('../../../src/controllers/resident.controller');
const { createResidentRoutes } = require('../../../src/routes/resident.routes');
const { DOMAIN_EVENTS } = require('../../../src/events/eventTypes');
const { AppError, errorHandler } = require('../../../src/middlewares/errorHandler');
const { requireRole } = require('../../../src/middlewares/authMiddleware');

describe('Resident CRUD & Soft-Delete module (FR-09)', () => {
  const householdId = '11111111-1111-4111-8111-111111111111';
  const residentId = '22222222-2222-4222-8222-222222222222';

  function createMockDeps() {
    return {
      residentRepository: {
        findMany: jest.fn(),
        findById: jest.fn(),
        findByCccd: jest.fn(),
        createWithHistory: jest.fn(),
        updateWithHistory: jest.fn(),
        softDeleteWithHistory: jest.fn(),
        findHistories: jest.fn(),
      },
      householdRepository: {
        findById: jest.fn(),
      },
      eventBus: {
        publish: jest.fn().mockResolvedValue({}),
      },
    };
  }

  describe('Resident Validators', () => {
    test('listResidentsQuerySchema handles isActive="false" accurately (no truthy coercion bug)', () => {
      expect(listResidentsQuerySchema.parse({}).isActive).toBe(true);
      expect(listResidentsQuerySchema.parse({ isActive: 'false' }).isActive).toBe(false);
      expect(listResidentsQuerySchema.parse({ isActive: 'true' }).isActive).toBe(true);
      expect(() => listResidentsQuerySchema.parse({ isActive: 'maybe' })).toThrow();
    });

    test('createResidentBodySchema validates fields and rejects "Chủ hộ", invalid CCCD or phone', () => {
      const parsed = createResidentBodySchema.parse({
        householdId,
        fullName: '  Trần Thị B ',
        cccd: '001095000002',
        dateOfBirth: '1995-03-10',
        gender: 'FEMALE',
        phone: '0912345678',
        relationshipToHead: 'Vợ',
      });
      expect(parsed.changeType).toBe('MOVE_IN');
      expect(parsed.fullName).toBe('Trần Thị B');

      expect(() =>
        createResidentBodySchema.parse({
          householdId,
          fullName: 'Test',
          dateOfBirth: '1995-03-10',
          gender: 'MALE',
          relationshipToHead: 'Chủ hộ',
        })
      ).toThrow();

      expect(() =>
        createResidentBodySchema.parse({
          householdId,
          fullName: 'Test',
          cccd: '123',
          dateOfBirth: '1995-03-10',
          gender: 'MALE',
          relationshipToHead: 'Con',
        })
      ).toThrow();

      expect(() =>
        createResidentBodySchema.parse({
          householdId,
          fullName: 'Test',
          phone: '12345',
          dateOfBirth: '1995-03-10',
          gender: 'MALE',
          relationshipToHead: 'Con',
        })
      ).toThrow();
    });

    test('updateResidentBodySchema rejects empty object and normalizes empty cccd/phone to null', () => {
      expect(() => updateResidentBodySchema.parse({})).toThrow();
      expect(updateResidentBodySchema.parse({ cccd: '', phone: '' })).toEqual({
        cccd: null,
        phone: null,
      });
    });

    test('deleteResidentQuerySchema defaults changeType to MOVE_OUT and allows DEATH', () => {
      expect(deleteResidentQuerySchema.parse({})).toEqual({
        changeType: 'MOVE_OUT',
        changeDate: undefined,
        note: undefined,
      });
      expect(deleteResidentQuerySchema.parse({ changeType: 'DEATH' }).changeType).toBe('DEATH');
      expect(() => deleteResidentQuerySchema.parse({ changeType: 'DELETE' })).toThrow();
    });
  });

  describe('ResidentService', () => {
    test('listResidents delegates filters and returns pagination meta', async () => {
      const deps = createMockDeps();
      deps.residentRepository.findMany.mockResolvedValueOnce({
        items: [{ id: residentId, fullName: 'Nguyễn Văn A' }],
        total: 12,
      });

      const service = new ResidentService(deps);
      const result = await service.listResidents({
        page: 2,
        limit: 5,
        isActive: false,
        search: ' A ',
      });

      expect(deps.residentRepository.findMany).toHaveBeenCalledWith({
        page: 2,
        limit: 5,
        isActive: false,
        search: 'A',
      });
      expect(result.meta).toEqual({ total: 12, page: 2, limit: 5, totalPages: 3 });
    });

    test('createResident checks active household, duplicate CCCD, creates with history and emits event', async () => {
      const deps = createMockDeps();
      const service = new ResidentService(deps);
      const payload = {
        householdId,
        fullName: 'Lê Văn C',
        cccd: '001099000003',
        dateOfBirth: new Date('1999-01-01'),
        gender: 'MALE',
        relationshipToHead: 'Con',
        changeType: 'MOVE_IN',
      };

      deps.householdRepository.findById.mockResolvedValueOnce({
        id: householdId,
        status: 'MOVED_OUT',
      });
      await expect(service.createResident(payload, 'staff-1')).rejects.toMatchObject({
        statusCode: 400,
        code: 'INVALID_REFERENCE',
      });

      deps.householdRepository.findById.mockResolvedValueOnce({
        id: householdId,
        status: 'ACTIVE',
      });
      deps.residentRepository.findByCccd.mockResolvedValueOnce({ id: 'other' });
      await expect(service.createResident(payload, 'staff-1')).rejects.toMatchObject({
        statusCode: 409,
        code: 'DUPLICATE_ENTRY',
      });

      deps.householdRepository.findById.mockResolvedValueOnce({
        id: householdId,
        status: 'ACTIVE',
      });
      deps.residentRepository.findByCccd.mockResolvedValueOnce(null);
      deps.residentRepository.createWithHistory.mockResolvedValueOnce({
        id: residentId,
        fullName: 'Lê Văn C',
      });

      const created = await service.createResident(payload, 'staff-1');
      expect(created.resident.id).toBe(residentId);
      expect(deps.eventBus.publish).toHaveBeenCalledWith(
        DOMAIN_EVENTS.RESIDENCY_CHANGED,
        'Resident',
        { changeType: 'MOVE_IN' },
        { entityId: residentId, actorUserId: 'staff-1' }
      );
    });

    test('updateResident handles guards (404/409) and emits event only when relationship changes', async () => {
      const deps = createMockDeps();
      const service = new ResidentService(deps);

      deps.residentRepository.findById.mockResolvedValueOnce(null);
      await expect(service.updateResident(residentId, { fullName: 'X' })).rejects.toMatchObject({
        statusCode: 404,
      });

      deps.residentRepository.findById.mockResolvedValueOnce({ id: residentId, isActive: false });
      await expect(service.updateResident(residentId, { fullName: 'X' })).rejects.toMatchObject({
        statusCode: 409,
        code: 'CONFLICT',
      });

      deps.residentRepository.findById.mockResolvedValueOnce({
        id: residentId,
        isActive: true,
        isHead: true,
        relationshipToHead: 'Chủ hộ',
      });
      await expect(
        service.updateResident(residentId, { relationshipToHead: 'Con' })
      ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });

      deps.residentRepository.findById.mockResolvedValueOnce({
        id: residentId,
        isActive: true,
        isHead: false,
        cccd: '001099000003',
        relationshipToHead: 'Con',
      });
      deps.residentRepository.findByCccd.mockResolvedValueOnce({ id: 'other-id' });
      await expect(
        service.updateResident(residentId, { cccd: '001099000009' })
      ).rejects.toMatchObject({ statusCode: 409, code: 'DUPLICATE_ENTRY' });

      deps.residentRepository.findById.mockResolvedValueOnce({
        id: residentId,
        isActive: true,
        isHead: false,
        cccd: null,
        relationshipToHead: 'Bạn',
      });
      deps.residentRepository.updateWithHistory.mockResolvedValueOnce({
        id: residentId,
        relationshipToHead: 'Vợ',
      });

      await service.updateResident(residentId, { relationshipToHead: 'Vợ' }, 'staff-1');
      expect(deps.residentRepository.updateWithHistory).toHaveBeenCalledWith(
        residentId,
        { relationshipToHead: 'Vợ' },
        expect.objectContaining({
          changeType: 'UPDATE_RELATIONSHIP',
          note: 'Bạn → Vợ',
          recordedById: 'staff-1',
        })
      );
      expect(deps.eventBus.publish).toHaveBeenCalledWith(
        DOMAIN_EVENTS.RESIDENCY_CHANGED,
        'Resident',
        expect.objectContaining({
          changeType: 'UPDATE_RELATIONSHIP',
          previousRelationship: 'Bạn',
          newRelationship: 'Vợ',
        }),
        { entityId: residentId, actorUserId: 'staff-1' }
      );
    });

    test('deleteResident blocks missing, inactive and head residents; soft-deletes otherwise', async () => {
      const deps = createMockDeps();
      const service = new ResidentService(deps);

      deps.residentRepository.findById.mockResolvedValueOnce(null);
      await expect(service.deleteResident(residentId)).rejects.toMatchObject({ statusCode: 404 });

      deps.residentRepository.findById.mockResolvedValueOnce({ id: residentId, isActive: false });
      await expect(service.deleteResident(residentId)).rejects.toMatchObject({ statusCode: 409 });

      deps.residentRepository.findById.mockResolvedValueOnce({
        id: residentId,
        isActive: true,
        isHead: true,
      });
      await expect(service.deleteResident(residentId)).rejects.toMatchObject({ statusCode: 409 });

      deps.residentRepository.findById.mockResolvedValueOnce({
        id: residentId,
        isActive: true,
        isHead: false,
      });
      deps.residentRepository.softDeleteWithHistory.mockResolvedValueOnce({
        id: residentId,
        isActive: false,
        residencyStatus: 'MOVED_OUT',
      });

      const deleted = await service.deleteResident(
        residentId,
        { changeType: 'DEATH', note: 'Khai tử' },
        'admin-1'
      );
      expect(deleted.resident.isActive).toBe(false);
      expect(deps.eventBus.publish).toHaveBeenCalledWith(
        DOMAIN_EVENTS.RESIDENCY_CHANGED,
        'Resident',
        { changeType: 'DEATH' },
        { entityId: residentId, actorUserId: 'admin-1' }
      );
    });
  });

  describe('PrismaResidentRepository', () => {
    const sampleRow = {
      id: residentId,
      householdId,
      fullName: 'Lê Văn C',
      isActive: true,
      residencyStatus: 'PERMANENT',
      household: {
        id: householdId,
        householdCode: 'HK-601',
        headResidentId: 'head-1',
        apartment: { code: '601' },
      },
    };

    test('formatResident computes isHead and flattens apartmentCode', () => {
      expect(formatResident(sampleRow)).toMatchObject({
        id: residentId,
        isHead: false,
        household: { id: householdId, householdCode: 'HK-601', apartmentCode: '601' },
      });
      expect(
        formatResident({
          ...sampleRow,
          household: { ...sampleRow.household, headResidentId: residentId },
        }).isHead
      ).toBe(true);
    });

    test('softDeleteWithHistory deactivates resident, expires active temp residences and logs history', async () => {
      const tx = {
        resident: {
          update: jest.fn().mockResolvedValueOnce({
            ...sampleRow,
            isActive: false,
            residencyStatus: 'MOVED_OUT',
          }),
        },
        temporaryResidence: {
          updateMany: jest.fn().mockResolvedValueOnce({ count: 1 }),
        },
        residentHistory: {
          create: jest.fn().mockResolvedValueOnce({}),
        },
      };

      const repo = new PrismaResidentRepository({
        $transaction: jest.fn((cb) => cb(tx)),
      });

      const changeDate = new Date('2026-07-01');
      const result = await repo.softDeleteWithHistory(residentId, {
        changeType: 'MOVE_OUT',
        changeDate,
        note: 'Chuyển công tác',
        recordedById: 'staff-1',
      });

      expect(tx.temporaryResidence.updateMany).toHaveBeenCalledWith({
        where: { residentId, status: 'ACTIVE' },
        data: { status: 'EXPIRED' },
      });
      expect(tx.residentHistory.create).toHaveBeenCalledWith({
        data: {
          residentId,
          householdId,
          changeType: 'MOVE_OUT',
          changeDate,
          note: 'Chuyển công tác',
          recordedById: 'staff-1',
        },
      });
      expect(result.isActive).toBe(false);
    });
  });

  describe('Resident Routes RBAC', () => {
    function buildApp({ role = 'STAFF', authenticated = true, deps = createMockDeps() }) {
      const app = express();
      app.use(express.json());
      app.use(
        '/api/residents',
        createResidentRoutes({
          residentController: createResidentController(new ResidentService(deps)),
          authenticate: (req, _res, next) => {
            if (!authenticated) {
              return next(new AppError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập'));
            }
            req.user = { sub: 'actor-1', role };
            return next();
          },
          verifyActiveUser: (_req, _res, next) => next(),
          requireRole,
        })
      );
      app.use(errorHandler);
      return app;
    }

    test('GET returns 401 when unauthenticated, 200 for ACCOUNTANT; write endpoints return 403 for ACCOUNTANT', async () => {
      const deps = createMockDeps();
      deps.residentRepository.findMany.mockResolvedValue({ items: [], total: 0 });
      deps.householdRepository.findById.mockResolvedValue({ id: householdId, status: 'ACTIVE' });
      deps.residentRepository.findByCccd.mockResolvedValue(null);
      deps.residentRepository.createWithHistory.mockResolvedValue({
        id: residentId,
        fullName: 'A',
      });
      deps.residentRepository.findById.mockResolvedValue({
        id: residentId,
        isActive: true,
        isHead: false,
        relationshipToHead: 'Con',
      });
      deps.residentRepository.updateWithHistory.mockResolvedValue({
        id: residentId,
        fullName: 'B',
      });
      deps.residentRepository.softDeleteWithHistory.mockResolvedValue({
        id: residentId,
        isActive: false,
      });

      expect(
        (await request(buildApp({ authenticated: false, deps })).get('/api/residents')).status
      ).toBe(401);

      const accountantApp = buildApp({ role: 'ACCOUNTANT', deps });
      expect((await request(accountantApp).get('/api/residents?isActive=false')).status).toBe(200);
      expect(deps.residentRepository.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ isActive: false })
      );
      expect(
        (
          await request(accountantApp).post('/api/residents').send({
            householdId,
            fullName: 'A',
            dateOfBirth: '2000-01-01',
            gender: 'MALE',
            relationshipToHead: 'Con',
          })
        ).status
      ).toBe(403);
      expect(
        (await request(accountantApp).patch(`/api/residents/${residentId}`).send({ fullName: 'B' }))
          .status
      ).toBe(403);
      expect((await request(accountantApp).delete(`/api/residents/${residentId}`)).status).toBe(
        403
      );

      const staffApp = buildApp({ role: 'STAFF', deps });
      expect(
        (
          await request(staffApp).post('/api/residents').send({
            householdId,
            fullName: 'A',
            dateOfBirth: '2000-01-01',
            gender: 'MALE',
            relationshipToHead: 'Con',
          })
        ).status
      ).toBe(201);
      expect(
        (await request(staffApp).patch(`/api/residents/${residentId}`).send({ fullName: 'B' }))
          .status
      ).toBe(200);
      expect(
        (await request(staffApp).delete(`/api/residents/${residentId}?changeType=MOVE_OUT`)).status
      ).toBe(200);
    });
  });
});
