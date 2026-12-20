const express = require('express');
const request = require('supertest');
const {
  createTemporaryResidenceBodySchema,
  updateTemporaryResidenceBodySchema,
} = require('../../../src/validators/temporaryResidence.validator');
const { TemporaryResidenceService } = require('../../../src/services/temporaryResidence.service');
const {
  PrismaTemporaryResidenceRepository,
  formatTemporaryResidence,
} = require('../../../src/repositories/prisma/PrismaTemporaryResidenceRepository');
const {
  createTemporaryResidenceController,
} = require('../../../src/controllers/temporaryResidence.controller');
const { createTemporaryResidenceRoutes } = require('../../../src/routes/temporaryResidence.routes');
const { DOMAIN_EVENTS } = require('../../../src/events/eventTypes');
const { AppError, errorHandler } = require('../../../src/middlewares/errorHandler');
const { requireRole } = require('../../../src/middlewares/authMiddleware');

describe('Temporary Residence module (FR-10)', () => {
  const residentId = '11111111-1111-4111-8111-111111111111';
  const recordId = '22222222-2222-4222-8222-222222222222';

  function createMockDeps() {
    return {
      temporaryResidenceRepository: {
        findMany: jest.fn(),
        findById: jest.fn(),
        findActiveByResidentId: jest.fn(),
        createWithResidentSync: jest.fn(),
        updateWithResidentSync: jest.fn(),
        findAuthorityExportData: jest.fn(),
      },
      residentLookup: {
        findById: jest.fn(),
      },
      eventBus: {
        publish: jest.fn().mockResolvedValue({}),
      },
    };
  }

  describe('Validators', () => {
    test('createTemporaryResidenceBodySchema rejects endDate earlier than startDate', () => {
      expect(() =>
        createTemporaryResidenceBodySchema.parse({
          residentId,
          type: 'TEMPORARY_ABSENCE',
          startDate: '2026-06-10',
          endDate: '2026-06-01',
          address: 'Hà Nội',
          reason: 'Công tác',
        })
      ).toThrow();

      const valid = createTemporaryResidenceBodySchema.parse({
        residentId,
        type: 'TEMPORARY_RESIDENCE',
        startDate: '2026-06-01',
        endDate: '',
        address: '  Căn 601  ',
        reason: '  Ở nhờ  ',
      });
      expect(valid.endDate).toBeNull();
      expect(valid.address).toBe('Căn 601');
    });

    test('updateTemporaryResidenceBodySchema rejects empty object and invalid status', () => {
      expect(() => updateTemporaryResidenceBodySchema.parse({})).toThrow();
      expect(() => updateTemporaryResidenceBodySchema.parse({ status: 'ACTIVE' })).toThrow();
      expect(updateTemporaryResidenceBodySchema.parse({ status: 'EXPIRED' })).toEqual({
        status: 'EXPIRED',
      });
    });
  });

  describe('TemporaryResidenceService', () => {
    test('createTemporaryResidence checks active resident, prevents duplicate active record, syncs status and emits event', async () => {
      const deps = createMockDeps();
      const service = new TemporaryResidenceService(deps);
      const payload = {
        residentId,
        type: 'TEMPORARY_ABSENCE',
        startDate: new Date('2026-06-01'),
        endDate: new Date('2026-06-30'),
        address: 'Đà Nẵng',
        reason: 'Công tác',
      };

      deps.residentLookup.findById.mockResolvedValueOnce({ id: residentId, isActive: false });
      await expect(service.createTemporaryResidence(payload, 'staff-1')).rejects.toMatchObject({
        statusCode: 400,
        code: 'INVALID_REFERENCE',
      });

      deps.residentLookup.findById.mockResolvedValueOnce({ id: residentId, isActive: true });
      deps.temporaryResidenceRepository.findActiveByResidentId.mockResolvedValueOnce({
        id: recordId,
      });
      await expect(service.createTemporaryResidence(payload, 'staff-1')).rejects.toMatchObject({
        statusCode: 409,
        code: 'CONFLICT',
      });

      deps.residentLookup.findById.mockResolvedValueOnce({ id: residentId, isActive: true });
      deps.temporaryResidenceRepository.findActiveByResidentId.mockResolvedValueOnce(null);
      deps.temporaryResidenceRepository.createWithResidentSync.mockResolvedValueOnce({
        id: recordId,
        type: 'TEMPORARY_ABSENCE',
        status: 'ACTIVE',
      });

      const created = await service.createTemporaryResidence(payload, 'staff-1');
      expect(deps.temporaryResidenceRepository.createWithResidentSync).toHaveBeenCalledWith(
        expect.objectContaining({
          residencyStatus: 'TEMPORARY_ABSENT',
        })
      );
      expect(deps.eventBus.publish).toHaveBeenCalledWith(
        DOMAIN_EVENTS.RESIDENCY_CHANGED,
        'TemporaryResidence',
        expect.objectContaining({
          action: 'TEMPORARY_RESIDENCE_CREATED',
          type: 'TEMPORARY_ABSENCE',
        }),
        { entityId: recordId, actorUserId: 'staff-1' }
      );
      expect(created.temporaryResidence.id).toBe(recordId);
    });

    test('updateTemporaryResidence restores PERMANENT only for TEMPORARY_ABSENCE closure', async () => {
      const deps = createMockDeps();
      const service = new TemporaryResidenceService(deps);

      deps.temporaryResidenceRepository.findById.mockResolvedValueOnce(null);
      await expect(
        service.updateTemporaryResidence(recordId, { status: 'EXPIRED' })
      ).rejects.toMatchObject({ statusCode: 404 });

      deps.temporaryResidenceRepository.findById.mockResolvedValueOnce({
        id: recordId,
        status: 'EXPIRED',
      });
      await expect(
        service.updateTemporaryResidence(recordId, { address: 'New' })
      ).rejects.toMatchObject({ statusCode: 409 });

      deps.temporaryResidenceRepository.findById.mockResolvedValueOnce({
        id: recordId,
        residentId,
        type: 'TEMPORARY_ABSENCE',
        startDate: new Date('2026-06-10'),
        status: 'ACTIVE',
      });
      await expect(
        service.updateTemporaryResidence(recordId, { endDate: new Date('2026-06-01') })
      ).rejects.toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR' });

      deps.temporaryResidenceRepository.findById.mockResolvedValueOnce({
        id: recordId,
        residentId,
        type: 'TEMPORARY_ABSENCE',
        startDate: new Date('2026-06-01'),
        status: 'ACTIVE',
      });
      deps.temporaryResidenceRepository.updateWithResidentSync.mockResolvedValueOnce({
        id: recordId,
        status: 'EXPIRED',
      });
      await service.updateTemporaryResidence(recordId, { status: 'EXPIRED' }, 'staff-1');
      expect(deps.temporaryResidenceRepository.updateWithResidentSync).toHaveBeenLastCalledWith(
        recordId,
        { status: 'EXPIRED' },
        { residentId, residencyStatus: 'PERMANENT' }
      );

      deps.temporaryResidenceRepository.findById.mockResolvedValueOnce({
        id: recordId,
        residentId,
        type: 'TEMPORARY_RESIDENCE',
        startDate: new Date('2026-06-01'),
        status: 'ACTIVE',
      });
      deps.temporaryResidenceRepository.updateWithResidentSync.mockResolvedValueOnce({
        id: recordId,
        status: 'CANCELLED',
      });
      await service.updateTemporaryResidence(recordId, { status: 'CANCELLED' }, 'staff-1');
      expect(deps.temporaryResidenceRepository.updateWithResidentSync).toHaveBeenLastCalledWith(
        recordId,
        { status: 'CANCELLED' },
        null
      );
    });
  });

  describe('PrismaTemporaryResidenceRepository', () => {
    const row = {
      id: recordId,
      residentId,
      type: 'TEMPORARY_RESIDENCE',
      status: 'ACTIVE',
      resident: {
        id: residentId,
        fullName: 'Nguyễn Văn A',
        cccd: '001090000001',
        household: {
          householdCode: 'HK-601',
          apartment: { code: '601' },
        },
      },
    };

    test('formatTemporaryResidence flattens resident household info', () => {
      expect(formatTemporaryResidence(row).resident).toEqual({
        id: residentId,
        fullName: 'Nguyễn Văn A',
        cccd: '001090000001',
        householdCode: 'HK-601',
        apartmentCode: '601',
      });
    });

    test('createWithResidentSync creates record and updates resident status in transaction', async () => {
      const tx = {
        temporaryResidence: { create: jest.fn().mockResolvedValueOnce(row) },
        resident: { update: jest.fn().mockResolvedValueOnce({}) },
      };
      const repo = new PrismaTemporaryResidenceRepository({
        $transaction: jest.fn((cb) => cb(tx)),
      });

      const result = await repo.createWithResidentSync({
        residentId,
        type: 'TEMPORARY_RESIDENCE',
        startDate: new Date('2026-06-01'),
        address: 'Căn 601',
        reason: 'Ở nhờ',
        residencyStatus: 'TEMPORARY_RESIDENT',
      });

      expect(tx.resident.update).toHaveBeenCalledWith({
        where: { id: residentId },
        data: { residencyStatus: 'TEMPORARY_RESIDENT' },
      });
      expect(result.resident.apartmentCode).toBe('601');
    });
  });

  describe('Temporary Residence Routes RBAC', () => {
    function buildApp({ role = 'STAFF', authenticated = true, deps = createMockDeps() }) {
      const app = express();
      app.use(express.json());
      app.use(
        '/api/temporary-residences',
        createTemporaryResidenceRoutes({
          controller: createTemporaryResidenceController(new TemporaryResidenceService(deps)),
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

    test('allows ACCOUNTANT GET (200), blocks ACCOUNTANT POST/PATCH (403) and allows STAFF writes', async () => {
      const deps = createMockDeps();
      deps.temporaryResidenceRepository.findMany.mockResolvedValue({ items: [], total: 0 });
      deps.residentLookup.findById.mockResolvedValue({ id: residentId, isActive: true });
      deps.temporaryResidenceRepository.findActiveByResidentId.mockResolvedValue(null);
      deps.temporaryResidenceRepository.createWithResidentSync.mockResolvedValue({
        id: recordId,
        status: 'ACTIVE',
      });
      deps.temporaryResidenceRepository.findById.mockResolvedValue({
        id: recordId,
        residentId,
        type: 'TEMPORARY_ABSENCE',
        startDate: new Date('2026-06-01'),
        status: 'ACTIVE',
      });
      deps.temporaryResidenceRepository.updateWithResidentSync.mockResolvedValue({
        id: recordId,
        status: 'EXPIRED',
      });

      expect(
        (await request(buildApp({ authenticated: false, deps })).get('/api/temporary-residences'))
          .status
      ).toBe(401);

      const accountantApp = buildApp({ role: 'ACCOUNTANT', deps });
      expect((await request(accountantApp).get('/api/temporary-residences')).status).toBe(200);
      expect(
        (
          await request(accountantApp).post('/api/temporary-residences').send({
            residentId,
            type: 'TEMPORARY_ABSENCE',
            startDate: '2026-06-01',
            address: 'Huế',
            reason: 'Công tác',
          })
        ).status
      ).toBe(403);
      expect(
        (
          await request(accountantApp)
            .patch(`/api/temporary-residences/${recordId}`)
            .send({ status: 'EXPIRED' })
        ).status
      ).toBe(403);

      const staffApp = buildApp({ role: 'STAFF', deps });
      expect(
        (
          await request(staffApp).post('/api/temporary-residences').send({
            residentId,
            type: 'TEMPORARY_ABSENCE',
            startDate: '2026-06-01',
            address: 'Huế',
            reason: 'Công tác',
          })
        ).status
      ).toBe(201);
      expect(
        (
          await request(staffApp)
            .patch(`/api/temporary-residences/${recordId}`)
            .send({ status: 'EXPIRED' })
        ).status
      ).toBe(200);
    });
  });
});
