const express = require('express');
const request = require('supertest');
const { ApartmentService } = require('../../../src/services/apartment.service');
const {
  PrismaApartmentRepository,
} = require('../../../src/repositories/prisma/PrismaApartmentRepository');
const { createApartmentController } = require('../../../src/controllers/apartment.controller');
const { createApartmentRoutes } = require('../../../src/routes/apartment.routes');
const { AppError, errorHandler } = require('../../../src/middlewares/errorHandler');
const { requireRole } = require('../../../src/middlewares/authMiddleware');

describe('Apartment module (Service, Repository & Routes)', () => {
  describe('ApartmentService', () => {
    function createMockRepo() {
      return {
        findMany: jest.fn(),
        findById: jest.fn(),
        findByCode: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      };
    }

    test('listApartments delegates filters and computes pagination meta accurately', async () => {
      const mockRepo = createMockRepo();
      mockRepo.findMany.mockResolvedValueOnce({
        items: [{ id: 'apt-1', code: '601', floor: 6, areaSqm: 75.5 }],
        total: 45,
      });

      const service = new ApartmentService(mockRepo);
      const result = await service.listApartments({ page: 2, limit: 20, floor: 6 });

      expect(mockRepo.findMany).toHaveBeenCalledWith({ page: 2, limit: 20, floor: 6 });
      expect(result).toEqual({
        items: [{ id: 'apt-1', code: '601', floor: 6, areaSqm: 75.5 }],
        meta: { total: 45, page: 2, limit: 20, totalPages: 3 },
      });
    });

    test('listApartments returns totalPages=0 when total is 0', async () => {
      const mockRepo = createMockRepo();
      mockRepo.findMany.mockResolvedValueOnce({ items: [], total: 0 });

      const service = new ApartmentService(mockRepo);
      const result = await service.listApartments({});

      expect(result.meta).toEqual({ total: 0, page: 1, limit: 20, totalPages: 0 });
    });

    test('createApartment checks duplicate code, creates record and returns { apartment }', async () => {
      const mockRepo = createMockRepo();
      mockRepo.findByCode.mockResolvedValueOnce(null);
      mockRepo.create.mockResolvedValueOnce({
        id: 'apt-2',
        code: 'P3001',
        floor: 30,
        areaSqm: 180,
        type: 'PENTHOUSE',
        status: 'VACANT',
      });

      const service = new ApartmentService(mockRepo);
      const result = await service.createApartment({
        code: 'p3001',
        floor: 30,
        areaSqm: 180,
        type: 'PENTHOUSE',
        status: 'VACANT',
      });

      expect(mockRepo.findByCode).toHaveBeenCalledWith('P3001');
      expect(mockRepo.create).toHaveBeenCalledWith({
        code: 'P3001',
        floor: 30,
        areaSqm: 180,
        type: 'PENTHOUSE',
        status: 'VACANT',
      });
      expect(result.apartment.code).toBe('P3001');
    });

    test('createApartment throws 409 DUPLICATE_ENTRY if apartment code already exists', async () => {
      const mockRepo = createMockRepo();
      mockRepo.findByCode.mockResolvedValueOnce({ id: 'apt-1', code: '601' });

      const service = new ApartmentService(mockRepo);

      await expect(
        service.createApartment({
          code: '601',
          floor: 6,
          areaSqm: 75.5,
        })
      ).rejects.toMatchObject({
        statusCode: 409,
        code: 'DUPLICATE_ENTRY',
      });
      expect(mockRepo.create).not.toHaveBeenCalled();
    });
  });

  describe('PrismaApartmentRepository', () => {
    test('builds search/filter where clauses, ordering and pagination offsets', async () => {
      const mockPrisma = {
        apartment: {
          findMany: jest.fn().mockResolvedValueOnce([{ id: 'apt-1', code: 'K101' }]),
          count: jest.fn().mockResolvedValueOnce(1),
          findUnique: jest.fn(),
          create: jest.fn(),
          update: jest.fn(),
        },
      };

      const repo = new PrismaApartmentRepository(mockPrisma);
      const result = await repo.findMany({
        page: 2,
        limit: 10,
        floor: 1,
        type: 'KIOSK',
        status: 'OCCUPIED',
        search: ' k1 ',
      });

      expect(mockPrisma.apartment.findMany).toHaveBeenCalledWith({
        where: {
          floor: 1,
          type: 'KIOSK',
          status: 'OCCUPIED',
          code: { contains: 'k1', mode: 'insensitive' },
        },
        select: expect.any(Object),
        orderBy: [{ floor: 'asc' }, { code: 'asc' }],
        skip: 10,
        take: 10,
      });
      expect(mockPrisma.apartment.count).toHaveBeenCalledWith({
        where: {
          floor: 1,
          type: 'KIOSK',
          status: 'OCCUPIED',
          code: { contains: 'k1', mode: 'insensitive' },
        },
      });
      expect(result).toEqual({
        items: [{ id: 'apt-1', code: 'K101' }],
        total: 1,
      });
    });
  });

  describe('Apartment Routes & RBAC integration', () => {
    function buildTestApp({ role = 'STAFF', authenticated = true, mockRepo }) {
      const service = new ApartmentService(mockRepo);
      const controller = createApartmentController(service);
      const authenticate = (req, _res, next) => {
        if (!authenticated) {
          return next(new AppError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập'));
        }
        req.user = { sub: 'u1', role };
        return next();
      };
      const verifyActiveUser = (_req, _res, next) => next();

      const app = express();
      app.use(express.json());
      app.use(
        '/api/apartments',
        createApartmentRoutes({
          apartmentController: controller,
          authenticate,
          verifyActiveUser,
          requireRole,
        })
      );
      app.use(errorHandler);
      return app;
    }

    test('GET /api/apartments returns 401 when unauthenticated and 200 for ACCOUNTANT', async () => {
      const mockRepo = {
        findMany: jest.fn().mockResolvedValue({
          items: [{ id: 'apt-1', code: '601', floor: 6, areaSqm: 75.5 }],
          total: 1,
        }),
      };

      const unauthApp = buildTestApp({ authenticated: false, mockRepo });
      const res401 = await request(unauthApp).get('/api/apartments');
      expect(res401.status).toBe(401);

      const accountantApp = buildTestApp({ role: 'ACCOUNTANT', mockRepo });
      const res200 = await request(accountantApp).get('/api/apartments?floor=6');
      expect(res200.status).toBe(200);
      expect(res200.body).toEqual({
        success: true,
        data: [{ id: 'apt-1', code: '601', floor: 6, areaSqm: 75.5 }],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
        error: null,
      });
    });

    test('POST /api/apartments enforces RBAC (403 for ACCOUNTANT) and returns 201 for STAFF', async () => {
      const mockRepo = {
        findByCode: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({
          id: 'apt-9',
          code: '1205',
          floor: 12,
          areaSqm: 88,
          type: 'RESIDENTIAL',
          status: 'VACANT',
        }),
      };

      const accountantApp = buildTestApp({ role: 'ACCOUNTANT', mockRepo });
      const res403 = await request(accountantApp)
        .post('/api/apartments')
        .send({ code: '1205', floor: 12, areaSqm: 88 });
      expect(res403.status).toBe(403);
      expect(mockRepo.create).not.toHaveBeenCalled();

      const staffApp = buildTestApp({ role: 'STAFF', mockRepo });
      const res201 = await request(staffApp)
        .post('/api/apartments')
        .send({ code: '1205', floor: 12, areaSqm: 88 });
      expect(res201.status).toBe(201);
      expect(res201.body.success).toBe(true);
      expect(res201.body.data.apartment.code).toBe('1205');
    });

    test('POST /api/apartments returns 400 on invalid body and 409 on duplicate code', async () => {
      const mockRepo = {
        findByCode: jest.fn().mockResolvedValue({ id: 'apt-1', code: '601' }),
        create: jest.fn(),
      };

      const adminApp = buildTestApp({ role: 'ADMIN', mockRepo });

      const res400 = await request(adminApp)
        .post('/api/apartments')
        .send({ code: '601', floor: 99, areaSqm: -5 });
      expect(res400.status).toBe(400);
      expect(res400.body.error.code).toBe('VALIDATION_ERROR');

      const res409 = await request(adminApp)
        .post('/api/apartments')
        .send({ code: '601', floor: 6, areaSqm: 75.5 });
      expect(res409.status).toBe(409);
      expect(res409.body.error.code).toBe('DUPLICATE_ENTRY');
    });
  });
});
