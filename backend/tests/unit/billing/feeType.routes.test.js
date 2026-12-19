const express = require('express');
const request = require('supertest');
const { createFeeTypeController } = require('../../../src/controllers/feeType.controller');
const { createFeeTypeRoutes } = require('../../../src/routes/feeType.routes');
const { createVoluntaryCampaignRoutes } = require('../../../src/routes/voluntaryCampaign.routes');
const { errorHandler } = require('../../../src/middlewares/errorHandler');
const { requireRole } = require('../../../src/middlewares/authMiddleware');

describe('FeeType & VoluntaryCampaign routes & controller', () => {
  const validId = '11111111-1111-4111-8111-111111111111';

  function buildTestApp(role = 'ACCOUNTANT') {
    const mockService = {
      listFeeTypes: jest.fn().mockResolvedValue({
        items: [{ id: validId, code: 'SERVICE_FEE', unitPrice: 5000 }],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      }),
      createFeeType: jest.fn().mockResolvedValue({
        feeType: { id: validId, code: 'SERVICE_FEE', unitPrice: 6000 },
      }),
      updateFeeType: jest.fn().mockResolvedValue({
        feeType: { id: validId, code: 'SERVICE_FEE', unitPrice: 7000 },
      }),
      deleteFeeType: jest.fn().mockResolvedValue({
        feeType: { id: validId, code: 'SERVICE_FEE', isActive: false },
      }),
      listVoluntaryCampaigns: jest.fn().mockResolvedValue({
        items: [{ id: validId, code: 'QUY_NGHEO', category: 'VOLUNTARY' }],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      }),
      createVoluntaryCampaign: jest.fn().mockResolvedValue({
        campaign: { id: validId, code: 'QUY_BIEN_DAO', category: 'VOLUNTARY' },
      }),
    };

    const controller = createFeeTypeController(mockService);
    const mockAuthenticate = (req, _res, next) => {
      req.user = { sub: 'user-1', role };
      next();
    };
    const mockVerifyActive = (_req, _res, next) => next();

    const app = express();
    app.use(express.json());
    app.use(
      '/api/fee-types',
      createFeeTypeRoutes({
        feeTypeController: controller,
        authenticate: mockAuthenticate,
        verifyActiveUser: mockVerifyActive,
        requireRole,
      })
    );
    app.use(
      '/api/voluntary-campaigns',
      createVoluntaryCampaignRoutes({
        feeTypeController: controller,
        authenticate: mockAuthenticate,
        verifyActiveUser: mockVerifyActive,
        requireRole,
      })
    );
    app.use(errorHandler);

    return { app, mockService };
  }

  test('STAFF can list fee-types and voluntary campaigns but gets 403 on write operations', async () => {
    const { app } = buildTestApp('STAFF');

    const getFeeRes = await request(app).get('/api/fee-types');
    expect(getFeeRes.status).toBe(200);
    expect(getFeeRes.body.success).toBe(true);

    const getVolRes = await request(app).get('/api/voluntary-campaigns');
    expect(getVolRes.status).toBe(200);

    const postFeeRes = await request(app).post('/api/fee-types').send({
      code: 'TEST_FEE',
      name: 'Phí test',
      category: 'MANDATORY',
      calculationMethod: 'FIXED',
      unitPrice: 10000,
    });
    expect(postFeeRes.status).toBe(403);

    const postVolRes = await request(app).post('/api/voluntary-campaigns').send({
      code: 'QUY_TEST',
      name: 'Quỹ test',
    });
    expect(postVolRes.status).toBe(403);
  });

  test('ACCOUNTANT can create, update, and deactivate fee types and create voluntary campaigns', async () => {
    const { app, mockService } = buildTestApp('ACCOUNTANT');

    const createRes = await request(app).post('/api/fee-types').send({
      code: 'service_fee',
      name: 'Phí dịch vụ',
      category: 'MANDATORY',
      calculationMethod: 'BY_AREA',
      unitPrice: 6000,
    });
    expect(createRes.status).toBe(201);
    expect(mockService.createFeeType).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'SERVICE_FEE', unitPrice: 6000 }),
      'user-1'
    );

    const patchRes = await request(app)
      .patch(`/api/fee-types/${validId}`)
      .send({ unitPrice: 7000 });
    expect(patchRes.status).toBe(200);
    expect(mockService.updateFeeType).toHaveBeenCalledWith(validId, { unitPrice: 7000 }, 'user-1');

    const delRes = await request(app).delete(`/api/fee-types/${validId}`);
    expect(delRes.status).toBe(200);
    expect(mockService.deleteFeeType).toHaveBeenCalledWith(validId, 'user-1');

    const volRes = await request(app).post('/api/voluntary-campaigns').send({
      code: 'quy_bien_dao',
      name: 'Quỹ vì biển đảo',
    });
    expect(volRes.status).toBe(201);
    expect(mockService.createVoluntaryCampaign).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'QUY_BIEN_DAO', name: 'Quỹ vì biển đảo' }),
      'user-1'
    );
  });

  test('returns 400 VALIDATION_ERROR on invalid UUID or empty PATCH body', async () => {
    const { app } = buildTestApp('ADMIN');

    const badPatch = await request(app)
      .patch('/api/fee-types/not-a-uuid')
      .send({ unitPrice: 5000 });
    expect(badPatch.status).toBe(400);
    expect(badPatch.body.error.code).toBe('VALIDATION_ERROR');

    const emptyPatch = await request(app).patch(`/api/fee-types/${validId}`).send({});
    expect(emptyPatch.status).toBe(400);
    expect(emptyPatch.body.error.code).toBe('VALIDATION_ERROR');
  });
});
