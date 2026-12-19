const express = require('express');
const request = require('supertest');
const {
  createBillingPeriodController,
} = require('../../../src/controllers/billingPeriod.controller');
const { createInvoiceController } = require('../../../src/controllers/invoice.controller');
const { createBillingPeriodRoutes } = require('../../../src/routes/billingPeriod.routes');
const { createInvoiceRoutes } = require('../../../src/routes/invoice.routes');
const { errorHandler } = require('../../../src/middlewares/errorHandler');
const { requireRole } = require('../../../src/middlewares/authMiddleware');

describe('BillingPeriod & Invoice routes & controllers', () => {
  const validId = '11111111-1111-4111-8111-111111111111';

  function buildTestApp(role = 'ACCOUNTANT') {
    const mockBillingService = {
      listBillingPeriods: jest.fn().mockResolvedValue({
        items: [{ id: validId, code: '2026-12', status: 'OPEN' }],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      }),
      createBillingPeriod: jest.fn().mockResolvedValue({
        billingPeriod: { id: validId, code: '2026-12', status: 'OPEN' },
      }),
      generateInvoices: jest.fn().mockResolvedValue({
        billingPeriod: { id: validId, code: '2026-12' },
        generatedCount: 3,
        invoices: [],
      }),
      closeBillingPeriod: jest.fn().mockResolvedValue({
        billingPeriod: { id: validId, code: '2026-12', status: 'CLOSED' },
      }),
    };

    const mockInvoiceService = {
      listInvoices: jest.fn().mockResolvedValue({
        items: [{ id: validId, invoiceCode: 'INV-2026-12-HK-601' }],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      }),
      getInvoiceById: jest.fn().mockResolvedValue({
        invoice: { id: validId, invoiceCode: 'INV-2026-12-HK-601', items: [] },
      }),
    };

    const mockAuthenticate = (req, _res, next) => {
      req.user = { sub: 'user-1', role };
      next();
    };
    const mockVerifyActive = (_req, _res, next) => next();

    const app = express();
    app.use(express.json());
    app.use(
      '/api/billing-periods',
      createBillingPeriodRoutes({
        billingPeriodController: createBillingPeriodController(mockBillingService),
        authenticate: mockAuthenticate,
        verifyActiveUser: mockVerifyActive,
        requireRole,
      })
    );
    app.use(
      '/api/invoices',
      createInvoiceRoutes({
        invoiceController: createInvoiceController(mockInvoiceService),
        authenticate: mockAuthenticate,
        verifyActiveUser: mockVerifyActive,
        requireRole,
      })
    );
    app.use(errorHandler);

    return { app, mockBillingService, mockInvoiceService };
  }

  test('STAFF can read billing periods and invoices but gets 403 on create/generate/close', async () => {
    const { app } = buildTestApp('STAFF');

    expect((await request(app).get('/api/billing-periods')).status).toBe(200);
    expect((await request(app).get('/api/invoices')).status).toBe(200);
    expect((await request(app).get(`/api/invoices/${validId}`)).status).toBe(200);

    const createRes = await request(app).post('/api/billing-periods').send({
      year: 2026,
      month: 12,
      dueDate: '2026-12-31',
    });
    expect(createRes.status).toBe(403);

    expect((await request(app).post(`/api/billing-periods/${validId}/generate`)).status).toBe(403);
    expect((await request(app).patch(`/api/billing-periods/${validId}/close`)).status).toBe(403);
  });

  test('ACCOUNTANT can create period, generate invoices with empty body, and close period', async () => {
    const { app, mockBillingService } = buildTestApp('ACCOUNTANT');

    const createRes = await request(app).post('/api/billing-periods').send({
      year: 2026,
      month: 12,
      dueDate: '2026-12-31',
    });
    expect(createRes.status).toBe(201);

    const genRes = await request(app).post(`/api/billing-periods/${validId}/generate`).send();
    expect(genRes.status).toBe(201);
    expect(mockBillingService.generateInvoices).toHaveBeenCalledWith(
      validId,
      { skipExisting: false },
      'user-1'
    );

    const closeRes = await request(app).patch(`/api/billing-periods/${validId}/close`);
    expect(closeRes.status).toBe(200);
    expect(mockBillingService.closeBillingPeriod).toHaveBeenCalledWith(validId, 'user-1');
  });
});
