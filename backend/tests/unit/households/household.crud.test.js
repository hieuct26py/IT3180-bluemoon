const express = require('express');
const request = require('supertest');
const { HouseholdService } = require('../../../src/services/household.service');
const {
  PrismaHouseholdRepository,
  HOUSEHOLD_DETAIL_INCLUDE,
} = require('../../../src/repositories/prisma/PrismaHouseholdRepository');
const { createHouseholdController } = require('../../../src/controllers/household.controller');
const { createHouseholdRoutes } = require('../../../src/routes/household.routes');
const { DOMAIN_EVENTS } = require('../../../src/events/eventTypes');
const { AppError, errorHandler } = require('../../../src/middlewares/errorHandler');
const { requireRole } = require('../../../src/middlewares/authMiddleware');

describe('Household CRUD module (Service, Repository & Routes)', () => {
  const validHouseholdId = '22222222-2222-4222-8222-222222222222';
  const validApartmentId = '11111111-1111-4111-8111-111111111111';
  const otherApartmentId = '33333333-3333-4333-8333-333333333333';

  function createMockDeps() {
    return {
      householdRepository: {
        findMany: jest.fn(),
        findById: jest.fn(),
        findByCode: jest.fn(),
        createWithApartmentSync: jest.fn(),
        updateWithApartmentSync: jest.fn(),
      },
      apartmentRepository: {
        findById: jest.fn(),
      },
      eventBus: {
        publish: jest.fn().mockResolvedValue({}),
      },
    };
  }

  describe('HouseholdService', () => {
    test('listHouseholds delegates filters and returns standard pagination meta', async () => {
      const deps = createMockDeps();
      deps.householdRepository.findMany.mockResolvedValueOnce({
        items: [{ id: validHouseholdId, householdCode: 'HK-601' }],
        total: 25,
      });

      const service = new HouseholdService(deps);
      const result = await service.listHouseholds({ page: 2, limit: 10, search: '  HK  ' });

      expect(deps.householdRepository.findMany).toHaveBeenCalledWith({
        page: 2,
        limit: 10,
        search: 'HK',
      });
      expect(result).toEqual({
        items: [{ id: validHouseholdId, householdCode: 'HK-601' }],
        meta: { total: 25, page: 2, limit: 10, totalPages: 3 },
      });
    });

    test('getHouseholdById returns { household } and throws 404 when missing', async () => {
      const deps = createMockDeps();
      deps.householdRepository.findById
        .mockResolvedValueOnce({ id: validHouseholdId, householdCode: 'HK-601', residents: [] })
        .mockResolvedValueOnce(null);

      const service = new HouseholdService(deps);
      const found = await service.getHouseholdById(validHouseholdId);
      expect(deps.householdRepository.findById).toHaveBeenCalledWith(validHouseholdId, {
        includeDetails: true,
      });
      expect(found.household.householdCode).toBe('HK-601');

      await expect(service.getHouseholdById(validHouseholdId)).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
      });
    });

    test('createHousehold validates uniqueness & apartment, creates household and publishes event', async () => {
      const deps = createMockDeps();
      deps.householdRepository.findByCode.mockResolvedValueOnce(null);
      deps.apartmentRepository.findById.mockResolvedValueOnce({
        id: validApartmentId,
        code: '601',
      });
      deps.householdRepository.createWithApartmentSync.mockResolvedValueOnce({
        id: validHouseholdId,
        householdCode: 'HK-601',
        apartmentId: validApartmentId,
        status: 'ACTIVE',
      });

      const service = new HouseholdService(deps);
      const moveInDate = new Date('2026-01-10');
      const result = await service.createHousehold(
        {
          householdCode: 'hk-601',
          apartmentId: validApartmentId,
          status: 'ACTIVE',
          moveInDate,
        },
        'staff-1'
      );

      expect(deps.householdRepository.findByCode).toHaveBeenCalledWith('HK-601');
      expect(deps.householdRepository.createWithApartmentSync).toHaveBeenCalledWith({
        householdCode: 'HK-601',
        apartmentId: validApartmentId,
        status: 'ACTIVE',
        moveInDate,
        recordedById: 'staff-1',
      });
      expect(deps.eventBus.publish).toHaveBeenCalledWith(
        DOMAIN_EVENTS.RESIDENCY_CHANGED,
        'Household',
        expect.objectContaining({
          action: 'HOUSEHOLD_CREATED',
          householdCode: 'HK-601',
        }),
        { entityId: validHouseholdId, actorUserId: 'staff-1' }
      );
      expect(result.household.householdCode).toBe('HK-601');
    });

    test('createHousehold throws 409 on duplicate code and 404 on missing apartment', async () => {
      const deps = createMockDeps();
      deps.householdRepository.findByCode.mockResolvedValueOnce({ id: validHouseholdId });

      const service = new HouseholdService(deps);
      await expect(
        service.createHousehold({
          householdCode: 'HK-601',
          apartmentId: validApartmentId,
          moveInDate: new Date('2026-01-01'),
        })
      ).rejects.toMatchObject({ statusCode: 409, code: 'DUPLICATE_ENTRY' });

      deps.householdRepository.findByCode.mockResolvedValueOnce(null);
      deps.apartmentRepository.findById.mockResolvedValueOnce(null);

      await expect(
        service.createHousehold({
          householdCode: 'HK-602',
          apartmentId: validApartmentId,
          moveInDate: new Date('2026-01-01'),
        })
      ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
    });

    test('updateHousehold handles status transition, date guard and publishes event on status/apartment change', async () => {
      const deps = createMockDeps();
      const existing = {
        id: validHouseholdId,
        householdCode: 'HK-601',
        apartmentId: validApartmentId,
        status: 'ACTIVE',
        moveInDate: new Date('2026-01-10'),
        moveOutDate: null,
      };
      deps.householdRepository.findById.mockResolvedValue(existing);
      deps.householdRepository.updateWithApartmentSync.mockResolvedValueOnce({
        ...existing,
        status: 'MOVED_OUT',
        moveOutDate: new Date('2026-02-01'),
      });

      const service = new HouseholdService(deps);

      await expect(
        service.updateHousehold(
          validHouseholdId,
          { moveOutDate: new Date('2026-01-05') },
          'staff-1'
        )
      ).rejects.toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR' });

      const result = await service.updateHousehold(
        validHouseholdId,
        { status: 'MOVED_OUT' },
        'staff-1'
      );

      expect(deps.householdRepository.updateWithApartmentSync).toHaveBeenCalledWith(
        validHouseholdId,
        expect.objectContaining({
          status: 'MOVED_OUT',
          moveOutDate: expect.any(Date),
        }),
        existing,
        { recordedById: 'staff-1' }
      );
      expect(deps.eventBus.publish).toHaveBeenCalledWith(
        DOMAIN_EVENTS.RESIDENCY_CHANGED,
        'Household',
        expect.objectContaining({
          action: 'HOUSEHOLD_UPDATED',
          previousStatus: 'ACTIVE',
          newStatus: 'MOVED_OUT',
        }),
        { entityId: validHouseholdId, actorUserId: 'staff-1' }
      );
      expect(result.household.status).toBe('MOVED_OUT');
    });

    test('updateHousehold throws 409 HOUSEHOLD_MOVED_OUT when household already moved out', async () => {
      const deps = createMockDeps();
      deps.householdRepository.findById.mockResolvedValue({
        id: validHouseholdId,
        householdCode: 'HK-601',
        apartmentId: validApartmentId,
        status: 'MOVED_OUT',
        moveInDate: new Date('2026-01-01'),
        moveOutDate: new Date('2026-12-15'),
      });
      const service = new HouseholdService(deps);

      await expect(
        service.updateHousehold(validHouseholdId, { householdCode: 'HK-601B' }, 'staff-1')
      ).rejects.toMatchObject({ statusCode: 409, code: 'HOUSEHOLD_MOVED_OUT' });
      expect(deps.householdRepository.updateWithApartmentSync).not.toHaveBeenCalled();
    });
  });

  describe('PrismaHouseholdRepository', () => {
    test('HOUSEHOLD_DETAIL_INCLUDE filters active residents only', () => {
      expect(HOUSEHOLD_DETAIL_INCLUDE.residents).toEqual({
        where: { isActive: true },
        orderBy: [{ createdAt: 'asc' }],
      });
    });

    test('findMany builds search/filter clauses across householdCode, apartment and headResident', async () => {
      const mockPrisma = {
        household: {
          findMany: jest.fn().mockResolvedValueOnce([{ id: validHouseholdId }]),
          count: jest.fn().mockResolvedValueOnce(1),
        },
      };

      const repo = new PrismaHouseholdRepository(mockPrisma);
      const result = await repo.findMany({
        page: 1,
        limit: 10,
        status: 'ACTIVE',
        floor: 6,
        search: 'Nguyễn',
      });

      expect(mockPrisma.household.findMany).toHaveBeenCalledWith({
        where: {
          status: 'ACTIVE',
          apartment: { floor: 6 },
          OR: [
            { householdCode: { contains: 'Nguyễn', mode: 'insensitive' } },
            { apartment: { code: { contains: 'Nguyễn', mode: 'insensitive' } } },
            { headResident: { fullName: { contains: 'Nguyễn', mode: 'insensitive' } } },
          ],
        },
        include: expect.any(Object),
        orderBy: [{ createdAt: 'desc' }],
        skip: 0,
        take: 10,
      });
      expect(result).toEqual({ items: [{ id: validHouseholdId }], total: 1 });
    });

    test('createWithApartmentSync creates head resident, history MOVE_IN and marks apartment OCCUPIED', async () => {
      const tx = {
        household: {
          create: jest
            .fn()
            .mockResolvedValueOnce({ id: validHouseholdId, apartmentId: validApartmentId }),
          update: jest
            .fn()
            .mockResolvedValueOnce({ id: validHouseholdId, headResidentId: 'res-1' }),
          findUnique: jest.fn().mockResolvedValueOnce({
            id: validHouseholdId,
            householdCode: 'HK-601',
            headResidentId: 'res-1',
          }),
        },
        resident: {
          create: jest.fn().mockResolvedValueOnce({ id: 'res-1' }),
        },
        residentHistory: {
          create: jest.fn().mockResolvedValueOnce({ id: 'hist-1' }),
        },
        apartment: {
          update: jest.fn().mockResolvedValueOnce({ id: validApartmentId, status: 'OCCUPIED' }),
        },
      };

      const mockPrisma = {
        $transaction: jest.fn((cb) => cb(tx)),
      };

      const repo = new PrismaHouseholdRepository(mockPrisma);
      const moveInDate = new Date('2026-01-01');
      const created = await repo.createWithApartmentSync({
        householdCode: 'HK-601',
        apartmentId: validApartmentId,
        moveInDate,
        recordedById: 'staff-1',
        headResident: {
          fullName: 'Nguyễn Văn An',
          dateOfBirth: new Date('1990-01-01'),
          gender: 'MALE',
        },
      });

      expect(tx.resident.create).toHaveBeenCalledTimes(1);
      expect(tx.residentHistory.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          residentId: 'res-1',
          householdId: validHouseholdId,
          changeType: 'MOVE_IN',
          recordedById: 'staff-1',
        }),
      });
      expect(tx.apartment.update).toHaveBeenCalledWith({
        where: { id: validApartmentId },
        data: { status: 'OCCUPIED' },
      });
      expect(created.headResidentId).toBe('res-1');
    });

    test('updateWithApartmentSync syncs both previous and target apartment statuses', async () => {
      const tx = {
        household: {
          update: jest.fn().mockResolvedValueOnce({
            id: validHouseholdId,
            apartmentId: otherApartmentId,
            status: 'ACTIVE',
          }),
          count: jest.fn().mockResolvedValueOnce(0).mockResolvedValueOnce(1),
          findUnique: jest.fn().mockResolvedValueOnce({
            id: validHouseholdId,
            apartmentId: otherApartmentId,
            status: 'ACTIVE',
          }),
        },
        apartment: {
          update: jest.fn().mockResolvedValue({}),
        },
      };

      const mockPrisma = {
        $transaction: jest.fn((cb) => cb(tx)),
      };

      const repo = new PrismaHouseholdRepository(mockPrisma);
      await repo.updateWithApartmentSync(
        validHouseholdId,
        { apartmentId: otherApartmentId },
        { apartmentId: validApartmentId }
      );

      expect(tx.apartment.update).toHaveBeenNthCalledWith(1, {
        where: { id: validApartmentId },
        data: { status: 'VACANT' },
      });
      expect(tx.apartment.update).toHaveBeenNthCalledWith(2, {
        where: { id: otherApartmentId },
        data: { status: 'OCCUPIED' },
      });
    });

    test('updateWithApartmentSync cascades MOVED_OUT and MOVE_OUT history to active residents', async () => {
      const moveOutDate = new Date('2026-12-15');
      const tx = {
        household: {
          update: jest.fn().mockResolvedValueOnce({
            id: validHouseholdId,
            apartmentId: validApartmentId,
            status: 'MOVED_OUT',
            moveOutDate,
          }),
          count: jest.fn().mockResolvedValueOnce(0),
          findUnique: jest.fn().mockResolvedValueOnce({
            id: validHouseholdId,
            apartmentId: validApartmentId,
            status: 'MOVED_OUT',
            moveOutDate,
          }),
        },
        resident: {
          findMany: jest.fn().mockResolvedValueOnce([{ id: 'res-1' }, { id: 'res-2' }]),
          updateMany: jest.fn().mockResolvedValueOnce({ count: 2 }),
        },
        residentHistory: {
          createMany: jest.fn().mockResolvedValueOnce({ count: 2 }),
        },
        apartment: {
          update: jest.fn().mockResolvedValue({}),
        },
      };

      const mockPrisma = {
        $transaction: jest.fn((cb) => cb(tx)),
      };

      const repo = new PrismaHouseholdRepository(mockPrisma);
      await repo.updateWithApartmentSync(
        validHouseholdId,
        { status: 'MOVED_OUT', moveOutDate },
        { apartmentId: validApartmentId, status: 'ACTIVE' },
        { recordedById: 'staff-1' }
      );

      expect(tx.resident.updateMany).toHaveBeenCalledWith({
        where: { householdId: validHouseholdId, isActive: true },
        data: { residencyStatus: 'MOVED_OUT', isActive: false },
      });
      expect(tx.residentHistory.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            residentId: 'res-1',
            householdId: validHouseholdId,
            changeType: 'MOVE_OUT',
            changeDate: moveOutDate,
            recordedById: 'staff-1',
          }),
          expect.objectContaining({
            residentId: 'res-2',
            householdId: validHouseholdId,
            changeType: 'MOVE_OUT',
            changeDate: moveOutDate,
            recordedById: 'staff-1',
          }),
        ],
      });
    });
  });

  describe('Household Routes & RBAC integration', () => {
    function buildTestApp({ role = 'STAFF', authenticated = true, deps = createMockDeps() }) {
      const service = new HouseholdService(deps);
      const controller = createHouseholdController(service);
      const authenticate = (req, _res, next) => {
        if (!authenticated) {
          return next(new AppError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập'));
        }
        req.user = { sub: 'user-1', role };
        return next();
      };
      const verifyActiveUser = (_req, _res, next) => next();

      const app = express();
      app.use(express.json());
      app.use(
        '/api/households',
        createHouseholdRoutes({
          householdController: controller,
          authenticate,
          verifyActiveUser,
          requireRole,
        })
      );
      app.use(errorHandler);
      return app;
    }

    test('GET /api/households and GET /api/households/:id enforce auth & return data', async () => {
      const deps = createMockDeps();
      deps.householdRepository.findMany.mockResolvedValueOnce({
        items: [{ id: validHouseholdId, householdCode: 'HK-601' }],
        total: 1,
      });
      deps.householdRepository.findById.mockResolvedValueOnce({
        id: validHouseholdId,
        householdCode: 'HK-601',
        residents: [],
      });

      const unauthApp = buildTestApp({ authenticated: false, deps });
      expect((await request(unauthApp).get('/api/households')).status).toBe(401);

      const accountantApp = buildTestApp({ role: 'ACCOUNTANT', deps });
      const listRes = await request(accountantApp).get('/api/households');
      expect(listRes.status).toBe(200);
      expect(listRes.body.data).toHaveLength(1);
      expect(listRes.body.meta).toEqual({ total: 1, page: 1, limit: 20, totalPages: 1 });

      const detailRes = await request(accountantApp).get(`/api/households/${validHouseholdId}`);
      expect(detailRes.status).toBe(200);
      expect(detailRes.body.data.household.householdCode).toBe('HK-601');

      const badIdRes = await request(accountantApp).get('/api/households/bad-id');
      expect(badIdRes.status).toBe(400);
    });

    test('POST /api/households & PATCH /api/households/:id enforce RBAC (403 for ACCOUNTANT) and succeed for STAFF', async () => {
      const deps = createMockDeps();
      deps.householdRepository.findByCode.mockResolvedValue(null);
      deps.apartmentRepository.findById.mockResolvedValue({ id: validApartmentId });
      deps.householdRepository.createWithApartmentSync.mockResolvedValue({
        id: validHouseholdId,
        householdCode: 'HK-601',
        apartmentId: validApartmentId,
        status: 'ACTIVE',
      });
      deps.householdRepository.findById.mockResolvedValue({
        id: validHouseholdId,
        householdCode: 'HK-601',
        apartmentId: validApartmentId,
        status: 'ACTIVE',
        moveInDate: new Date('2026-01-01'),
        moveOutDate: null,
      });
      deps.householdRepository.updateWithApartmentSync.mockResolvedValue({
        id: validHouseholdId,
        householdCode: 'HK-601',
        apartmentId: validApartmentId,
        status: 'MOVED_OUT',
      });

      const accountantApp = buildTestApp({ role: 'ACCOUNTANT', deps });
      expect(
        (
          await request(accountantApp).post('/api/households').send({
            householdCode: 'HK-601',
            apartmentId: validApartmentId,
            moveInDate: '2026-01-01',
          })
        ).status
      ).toBe(403);
      expect(
        (
          await request(accountantApp)
            .patch(`/api/households/${validHouseholdId}`)
            .send({ status: 'MOVED_OUT' })
        ).status
      ).toBe(403);

      const staffApp = buildTestApp({ role: 'STAFF', deps });
      const createRes = await request(staffApp).post('/api/households').send({
        householdCode: 'HK-601',
        apartmentId: validApartmentId,
        moveInDate: '2026-01-01',
      });
      expect(createRes.status).toBe(201);
      expect(createRes.body.data.household.householdCode).toBe('HK-601');

      const updateRes = await request(staffApp)
        .patch(`/api/households/${validHouseholdId}`)
        .send({ status: 'MOVED_OUT' });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.household.status).toBe('MOVED_OUT');
    });
  });
});
