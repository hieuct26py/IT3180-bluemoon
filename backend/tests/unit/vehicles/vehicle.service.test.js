const express = require('express');
const request = require('supertest');
const { VehicleService } = require('../../../src/services/vehicle.service');
const { createVehicleController } = require('../../../src/controllers/vehicle.controller');
const { createVehicleRoutes } = require('../../../src/routes/vehicle.routes');
const { DOMAIN_EVENTS } = require('../../../src/events/eventTypes');
const { errorHandler } = require('../../../src/middlewares/errorHandler');
const { requireRole } = require('../../../src/middlewares/authMiddleware');

const HOUSEHOLD_ID = '11111111-1111-4111-8111-111111111111';
const VEHICLE_ID = '22222222-2222-4222-8222-222222222222';
const ACTOR_ID = '33333333-3333-4333-8333-333333333333';

function createMocks() {
  const vehicleRepository = {
    findMany: jest.fn(),
    findById: jest.fn(),
    findActiveByLicensePlate: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    softUnregister: jest.fn(),
  };

  const householdRepository = {
    findById: jest.fn(),
  };

  const eventBus = {
    publish: jest.fn().mockResolvedValue(undefined),
  };

  const service = new VehicleService({
    vehicleRepository,
    householdRepository,
    eventBus,
  });

  return { vehicleRepository, householdRepository, eventBus, service };
}

function buildTestApp(service, role = 'STAFF') {
  const app = express();
  app.use(express.json());
  const controller = createVehicleController(service);
  const routes = createVehicleRoutes({
    vehicleController: controller,
    authenticate: (req, _res, next) => {
      req.user = { sub: ACTOR_ID, role };
      next();
    },
    verifyActiveUser: (_req, _res, next) => next(),
    requireRole,
  });
  app.use('/api/vehicles', routes);
  app.use(errorHandler);
  return app;
}

describe('VehicleService & /api/vehicles', () => {
  describe('listVehicles', () => {
    it('returns paginated items and forwards isActive false and undefined properly', async () => {
      const { vehicleRepository, service } = createMocks();
      const sample = { id: VEHICLE_ID, licensePlate: '29A-123.45', isActive: false };
      vehicleRepository.findMany.mockResolvedValue({ items: [sample], total: 1 });

      const resultInactive = await service.listVehicles({
        page: 1,
        limit: 20,
        isActive: false,
      });

      expect(vehicleRepository.findMany).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
        isActive: false,
      });
      expect(resultInactive).toEqual({
        items: [sample],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });

      await service.listVehicles({ page: 2, limit: 10, isActive: undefined });
      expect(vehicleRepository.findMany).toHaveBeenLastCalledWith({
        page: 2,
        limit: 10,
        isActive: undefined,
      });
    });
  });

  describe('createVehicle', () => {
    it('creates vehicle for ACTIVE household, normalizes plate, defaults registeredAt and emits event', async () => {
      const { vehicleRepository, householdRepository, eventBus, service } = createMocks();
      householdRepository.findById.mockResolvedValue({ id: HOUSEHOLD_ID, status: 'ACTIVE' });
      vehicleRepository.findActiveByLicensePlate.mockResolvedValue(null);
      vehicleRepository.create.mockImplementation(async (data) => ({ id: VEHICLE_ID, ...data }));

      const result = await service.createVehicle(
        {
          householdId: HOUSEHOLD_ID,
          licensePlate: ' 29a - 123.45 ',
          vehicleType: 'MOTORBIKE',
        },
        ACTOR_ID
      );

      expect(vehicleRepository.findActiveByLicensePlate).toHaveBeenCalledWith('29A-123.45');
      expect(vehicleRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          householdId: HOUSEHOLD_ID,
          licensePlate: '29A-123.45',
          vehicleType: 'MOTORBIKE',
          isActive: true,
          registeredAt: expect.any(Date),
        })
      );
      expect(eventBus.publish).toHaveBeenCalledWith(
        DOMAIN_EVENTS.RESIDENCY_CHANGED,
        'Vehicle',
        {
          action: 'VEHICLE_REGISTERED',
          householdId: HOUSEHOLD_ID,
          licensePlate: '29A-123.45',
          vehicleType: 'MOTORBIKE',
        },
        { entityId: VEHICLE_ID, actorUserId: ACTOR_ID }
      );
      expect(result.vehicle.licensePlate).toBe('29A-123.45');
    });

    it('throws 404 HOUSEHOLD_NOT_FOUND when household does not exist', async () => {
      const { householdRepository, service } = createMocks();
      householdRepository.findById.mockResolvedValue(null);

      await expect(
        service.createVehicle({
          householdId: HOUSEHOLD_ID,
          licensePlate: '29A-123.45',
          vehicleType: 'CAR',
        })
      ).rejects.toMatchObject({
        statusCode: 404,
        code: 'HOUSEHOLD_NOT_FOUND',
      });
    });

    it('throws 409 HOUSEHOLD_INACTIVE when household status is MOVED_OUT', async () => {
      const { householdRepository, service } = createMocks();
      householdRepository.findById.mockResolvedValue({ id: HOUSEHOLD_ID, status: 'MOVED_OUT' });

      await expect(
        service.createVehicle({
          householdId: HOUSEHOLD_ID,
          licensePlate: '29A-123.45',
          vehicleType: 'CAR',
        })
      ).rejects.toMatchObject({
        statusCode: 409,
        code: 'HOUSEHOLD_INACTIVE',
      });
    });

    it('throws 409 DUPLICATE_LICENSE_PLATE when active plate already exists', async () => {
      const { vehicleRepository, householdRepository, service } = createMocks();
      householdRepository.findById.mockResolvedValue({ id: HOUSEHOLD_ID, status: 'ACTIVE' });
      vehicleRepository.findActiveByLicensePlate.mockResolvedValue({
        id: 'existing-id',
        licensePlate: '29A-123.45',
        isActive: true,
      });

      await expect(
        service.createVehicle({
          householdId: HOUSEHOLD_ID,
          licensePlate: '29a-123.45',
          vehicleType: 'MOTORBIKE',
        })
      ).rejects.toMatchObject({
        statusCode: 409,
        code: 'DUPLICATE_LICENSE_PLATE',
      });
    });

    it('allows re-registering a plate when no active duplicate exists', async () => {
      const { vehicleRepository, householdRepository, service } = createMocks();
      householdRepository.findById.mockResolvedValue({ id: HOUSEHOLD_ID, status: 'ACTIVE' });
      vehicleRepository.findActiveByLicensePlate.mockResolvedValue(null);
      vehicleRepository.create.mockImplementation(async (data) => ({ id: VEHICLE_ID, ...data }));

      const result = await service.createVehicle({
        householdId: HOUSEHOLD_ID,
        licensePlate: '30H-888.88',
        vehicleType: 'CAR',
        registeredAt: '2026-12-15',
      });

      expect(result.vehicle.isActive).toBe(true);
      expect(result.vehicle.licensePlate).toBe('30H-888.88');
    });

    it('handles concurrent createVehicle requests via P2002 so only one succeeds and allows re-registration after unregister', async () => {
      const store = [];
      let nextIdx = 1;
      const householdRepository = {
        findById: jest.fn().mockResolvedValue({ id: HOUSEHOLD_ID, status: 'ACTIVE' }),
      };
      const eventBus = { publish: jest.fn().mockResolvedValue(undefined) };
      const vehicleRepository = {
        findMany: jest.fn(),
        findById: jest.fn(async (id) => store.find((v) => v.id === id) || null),
        findActiveByLicensePlate: jest.fn(async (plate) => {
          // Giả lập race condition: cả hai request đều đọc trước khi ghi
          await Promise.resolve();
          return (
            store.find((v) => v.isActive && v.licensePlate.toUpperCase() === plate.toUpperCase()) ||
            null
          );
        }),
        create: jest.fn(async (data) => {
          const conflict = store.find(
            (v) => v.isActive && v.licensePlate.toUpperCase() === data.licensePlate.toUpperCase()
          );
          if (conflict) {
            const err = new Error('Unique constraint failed');
            err.code = 'P2002';
            throw err;
          }
          const created = { id: `veh-${nextIdx++}`, ...data };
          store.push(created);
          return created;
        }),
        update: jest.fn(),
        softUnregister: jest.fn(async (id, unregisteredAt) => {
          const found = store.find((v) => v.id === id);
          found.isActive = false;
          found.unregisteredAt = unregisteredAt;
          return { ...found };
        }),
      };

      const service = new VehicleService({ vehicleRepository, householdRepository, eventBus });
      const results = await Promise.allSettled([
        service.createVehicle({
          householdId: HOUSEHOLD_ID,
          licensePlate: '30A-123.45',
          vehicleType: 'CAR',
          registeredAt: '2026-12-01',
        }),
        service.createVehicle({
          householdId: HOUSEHOLD_ID,
          licensePlate: ' 30a-123.45 ',
          vehicleType: 'CAR',
          registeredAt: '2026-12-01',
        }),
      ]);

      const fulfilled = results.filter((r) => r.status === 'fulfilled');
      const rejected = results.filter((r) => r.status === 'rejected');
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect(rejected[0].reason).toMatchObject({
        statusCode: 409,
        code: 'DUPLICATE_LICENSE_PLATE',
      });

      const createdId = fulfilled[0].value.vehicle.id;
      await service.unregisterVehicle(createdId, { unregisteredAt: '2026-12-10' });

      const reregistered = await service.createVehicle({
        householdId: HOUSEHOLD_ID,
        licensePlate: '30A-123.45',
        vehicleType: 'CAR',
        registeredAt: '2026-12-15',
      });
      expect(reregistered.vehicle.isActive).toBe(true);
    });

    it('uses Vietnam timezone (Asia/Ho_Chi_Minh) default date around midnight UTC/VN', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-12-31T17:30:00.000Z')); // 2027-01-01 00:30 VN
      try {
        const { vehicleRepository, householdRepository, service } = createMocks();
        householdRepository.findById.mockResolvedValue({ id: HOUSEHOLD_ID, status: 'ACTIVE' });
        vehicleRepository.findActiveByLicensePlate.mockResolvedValue(null);
        vehicleRepository.create.mockImplementation(async (data) => ({ id: VEHICLE_ID, ...data }));

        const created = await service.createVehicle({
          householdId: HOUSEHOLD_ID,
          licensePlate: '29A-777.88',
          vehicleType: 'MOTORBIKE',
        });
        expect(created.vehicle.registeredAt).toEqual(new Date('2027-01-01T00:00:00.000Z'));

        vehicleRepository.findById.mockResolvedValue(created.vehicle);
        vehicleRepository.softUnregister.mockImplementation(async (_id, unregisteredAt) => ({
          ...created.vehicle,
          isActive: false,
          unregisteredAt,
        }));
        const unregistered = await service.unregisterVehicle(VEHICLE_ID);
        expect(unregistered.vehicle.unregisteredAt).toEqual(new Date('2027-01-01T00:00:00.000Z'));

        const explicit = await service.createVehicle({
          householdId: HOUSEHOLD_ID,
          licensePlate: '29A-777.99',
          vehicleType: 'CAR',
          registeredAt: '2026-12-15',
        });
        expect(explicit.vehicle.registeredAt).toEqual(new Date('2026-12-15T00:00:00.000Z'));
      } finally {
        jest.useRealTimers();
      }
    });
  });

  describe('updateVehicle', () => {
    it('updates active vehicle and emits audit event', async () => {
      const { vehicleRepository, eventBus, service } = createMocks();
      vehicleRepository.findById.mockResolvedValue({
        id: VEHICLE_ID,
        householdId: HOUSEHOLD_ID,
        licensePlate: '29A-123.45',
        vehicleType: 'MOTORBIKE',
        isActive: true,
      });
      vehicleRepository.findActiveByLicensePlate.mockResolvedValue(null);
      vehicleRepository.update.mockResolvedValue({
        id: VEHICLE_ID,
        householdId: HOUSEHOLD_ID,
        licensePlate: '30A-999.99',
        vehicleType: 'CAR',
        isActive: true,
      });

      const result = await service.updateVehicle(
        VEHICLE_ID,
        { licensePlate: ' 30a-999.99 ', vehicleType: 'CAR' },
        ACTOR_ID
      );

      expect(vehicleRepository.findActiveByLicensePlate).toHaveBeenCalledWith(
        '30A-999.99',
        VEHICLE_ID
      );
      expect(vehicleRepository.update).toHaveBeenCalledWith(VEHICLE_ID, {
        licensePlate: '30A-999.99',
        vehicleType: 'CAR',
      });
      expect(eventBus.publish).toHaveBeenCalledWith(
        DOMAIN_EVENTS.RESIDENCY_CHANGED,
        'Vehicle',
        {
          action: 'VEHICLE_UPDATED',
          householdId: HOUSEHOLD_ID,
          licensePlate: '30A-999.99',
          vehicleType: 'CAR',
          updatedFields: ['licensePlate', 'vehicleType'],
        },
        { entityId: VEHICLE_ID, actorUserId: ACTOR_ID }
      );
      expect(result.vehicle.vehicleType).toBe('CAR');
    });

    it('throws 404 when vehicle does not exist', async () => {
      const { vehicleRepository, service } = createMocks();
      vehicleRepository.findById.mockResolvedValue(null);

      await expect(service.updateVehicle(VEHICLE_ID, { vehicleType: 'CAR' })).rejects.toMatchObject(
        {
          statusCode: 404,
          code: 'NOT_FOUND',
        }
      );
    });

    it('throws 409 VEHICLE_ALREADY_UNREGISTERED when vehicle is inactive', async () => {
      const { vehicleRepository, service } = createMocks();
      vehicleRepository.findById.mockResolvedValue({
        id: VEHICLE_ID,
        isActive: false,
      });

      await expect(service.updateVehicle(VEHICLE_ID, { vehicleType: 'CAR' })).rejects.toMatchObject(
        {
          statusCode: 409,
          code: 'VEHICLE_ALREADY_UNREGISTERED',
        }
      );
    });

    it('throws 409 DUPLICATE_LICENSE_PLATE when updating to another active plate', async () => {
      const { vehicleRepository, service } = createMocks();
      vehicleRepository.findById.mockResolvedValue({
        id: VEHICLE_ID,
        licensePlate: '29A-123.45',
        isActive: true,
      });
      vehicleRepository.findActiveByLicensePlate.mockResolvedValue({
        id: 'other-vehicle-id',
        licensePlate: '30A-999.99',
        isActive: true,
      });

      await expect(
        service.updateVehicle(VEHICLE_ID, { licensePlate: '30A-999.99' })
      ).rejects.toMatchObject({
        statusCode: 409,
        code: 'DUPLICATE_LICENSE_PLATE',
      });
    });

    it('maps Prisma P2002 on updateVehicle to 409 DUPLICATE_LICENSE_PLATE', async () => {
      const { vehicleRepository, service } = createMocks();
      vehicleRepository.findById.mockResolvedValue({
        id: VEHICLE_ID,
        licensePlate: '29A-123.45',
        isActive: true,
      });
      vehicleRepository.findActiveByLicensePlate.mockResolvedValue(null);
      const err = new Error('Unique constraint failed');
      err.code = 'P2002';
      vehicleRepository.update.mockRejectedValue(err);

      await expect(
        service.updateVehicle(VEHICLE_ID, { licensePlate: '30A-999.99' })
      ).rejects.toMatchObject({
        statusCode: 409,
        code: 'DUPLICATE_LICENSE_PLATE',
      });
    });
  });

  describe('unregisterVehicle', () => {
    it('soft-unregisters active vehicle and emits audit event', async () => {
      const { vehicleRepository, eventBus, service } = createMocks();
      vehicleRepository.findById.mockResolvedValue({
        id: VEHICLE_ID,
        householdId: HOUSEHOLD_ID,
        licensePlate: '29A-123.45',
        vehicleType: 'MOTORBIKE',
        isActive: true,
        registeredAt: new Date('2026-10-01T00:00:00.000Z'),
      });
      vehicleRepository.softUnregister.mockResolvedValue({
        id: VEHICLE_ID,
        householdId: HOUSEHOLD_ID,
        licensePlate: '29A-123.45',
        vehicleType: 'MOTORBIKE',
        isActive: false,
        unregisteredAt: new Date('2026-12-20T00:00:00.000Z'),
      });

      const result = await service.unregisterVehicle(
        VEHICLE_ID,
        { unregisteredAt: '2026-12-20' },
        ACTOR_ID
      );

      expect(vehicleRepository.softUnregister).toHaveBeenCalledWith(
        VEHICLE_ID,
        new Date('2026-12-20T00:00:00.000Z')
      );
      expect(eventBus.publish).toHaveBeenCalledWith(
        DOMAIN_EVENTS.RESIDENCY_CHANGED,
        'Vehicle',
        {
          action: 'VEHICLE_UNREGISTERED',
          householdId: HOUSEHOLD_ID,
          licensePlate: '29A-123.45',
          vehicleType: 'MOTORBIKE',
          unregisteredAt: '2026-12-20',
        },
        { entityId: VEHICLE_ID, actorUserId: ACTOR_ID }
      );
      expect(result.vehicle.isActive).toBe(false);
    });

    it('throws 404 when vehicle does not exist', async () => {
      const { vehicleRepository, service } = createMocks();
      vehicleRepository.findById.mockResolvedValue(null);

      await expect(service.unregisterVehicle(VEHICLE_ID)).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
      });
    });

    it('throws 409 when vehicle is already unregistered', async () => {
      const { vehicleRepository, service } = createMocks();
      vehicleRepository.findById.mockResolvedValue({
        id: VEHICLE_ID,
        isActive: false,
      });

      await expect(service.unregisterVehicle(VEHICLE_ID)).rejects.toMatchObject({
        statusCode: 409,
        code: 'VEHICLE_ALREADY_UNREGISTERED',
      });
    });

    it('throws 400 INVALID_UNREGISTER_DATE when unregisteredAt is before registeredAt', async () => {
      const { vehicleRepository, service } = createMocks();
      vehicleRepository.findById.mockResolvedValue({
        id: VEHICLE_ID,
        isActive: true,
        registeredAt: new Date('2026-12-10T00:00:00.000Z'),
      });

      await expect(
        service.unregisterVehicle(VEHICLE_ID, { unregisteredAt: '2026-12-01' })
      ).rejects.toMatchObject({
        statusCode: 400,
        code: 'INVALID_UNREGISTER_DATE',
      });
    });
  });

  describe('RBAC routes', () => {
    it('allows ACCOUNTANT to GET but blocks POST, PATCH and DELETE with 403', async () => {
      const { vehicleRepository, service } = createMocks();
      vehicleRepository.findMany.mockResolvedValue({ items: [], total: 0 });
      const app = buildTestApp(service, 'ACCOUNTANT');

      const getRes = await request(app).get('/api/vehicles');
      expect(getRes.status).toBe(200);
      expect(getRes.body.success).toBe(true);

      const postRes = await request(app).post('/api/vehicles').send({
        householdId: HOUSEHOLD_ID,
        licensePlate: '29A-123.45',
        vehicleType: 'MOTORBIKE',
      });
      expect(postRes.status).toBe(403);

      const patchRes = await request(app)
        .patch(`/api/vehicles/${VEHICLE_ID}`)
        .send({ vehicleType: 'CAR' });
      expect(patchRes.status).toBe(403);

      const deleteRes = await request(app).delete(`/api/vehicles/${VEHICLE_ID}`);
      expect(deleteRes.status).toBe(403);
    });

    it('allows STAFF to POST /api/vehicles and returns 201 envelope', async () => {
      const { vehicleRepository, householdRepository, service } = createMocks();
      householdRepository.findById.mockResolvedValue({ id: HOUSEHOLD_ID, status: 'ACTIVE' });
      vehicleRepository.findActiveByLicensePlate.mockResolvedValue(null);
      vehicleRepository.create.mockImplementation(async (data) => ({ id: VEHICLE_ID, ...data }));
      const app = buildTestApp(service, 'STAFF');

      const res = await request(app).post('/api/vehicles').send({
        householdId: HOUSEHOLD_ID,
        licensePlate: '29a - 555.66',
        vehicleType: 'CAR',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.vehicle.licensePlate).toBe('29A-555.66');
    });
  });
});
