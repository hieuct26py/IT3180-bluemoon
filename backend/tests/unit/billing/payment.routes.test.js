const express = require('express');
const request = require('supertest');
const { createPaymentController } = require('../../../src/controllers/payment.controller');
const { createPaymentRoutes } = require('../../../src/routes/payment.routes');
const { createHouseholdRoutes } = require('../../../src/routes/household.routes');
const { errorHandler } = require('../../../src/middlewares/errorHandler');
const { requireRole } = require('../../../src/middlewares/authMiddleware');

describe('Payment routes & controller', () => {
  const validId = '11111111-1111-4111-8111-111111111111';
  const validId2 = '22222222-2222-4222-8222-222222222222';

  function buildTestApp(role = 'ACCOUNTANT') {
    const mockPaymentService = {
      listPayments: jest.fn().mockResolvedValue({
        items: [{ id: validId, receiptCode: 'PT-202612-ABCDEF', amount: 400000 }],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      }),
      getPaymentReceipt: jest.fn().mockResolvedValue({
        receipt: { id: validId, receiptCode: 'PT-202612-ABCDEF', amount: 400000 },
      }),
      getHouseholdPaymentHistory: jest.fn().mockResolvedValue({
        household: { id: validId, householdCode: 'HK-601' },
        items: [{ id: validId2, amount: 400000 }],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      }),
      createPayment: jest.fn().mockResolvedValue({
        payment: { id: validId, receiptCode: 'PT-202612-ABCDEF', amount: 400000 },
        idempotentReplay: false,
      }),
      voidPayment: jest.fn().mockResolvedValue({
        payment: { id: validId, status: 'VOIDED', voidReason: 'Thu nhầm' },
      }),
    };

    const paymentController = createPaymentController(mockPaymentService);
    const mockAuthenticate = (req, _res, next) => {
      req.user = { sub: 'acc-1', role };
      next();
    };
    const mockVerifyActive = (_req, _res, next) => next();

    const app = express();
    app.use(express.json());
    app.use(
      '/api/payments',
      createPaymentRoutes({
        paymentController,
        authenticate: mockAuthenticate,
        verifyActiveUser: mockVerifyActive,
        requireRole,
      })
    );
    app.use(
      '/api/households',
      createHouseholdRoutes({
        paymentController,
        authenticate: mockAuthenticate,
        verifyActiveUser: mockVerifyActive,
        requireRole,
      })
    );
    app.use(errorHandler);

    return { app, mockPaymentService };
  }

  test('STAFF can read payments, receipts and household history but gets 403 on create/void', async () => {
    const { app } = buildTestApp('STAFF');

    expect((await request(app).get('/api/payments')).status).toBe(200);
    expect((await request(app).get(`/api/payments/${validId}/receipt`)).status).toBe(200);

    const historyRes = await request(app).get(`/api/households/${validId}/payment-history`);
    expect(historyRes.status).toBe(200);
    expect(Array.isArray(historyRes.body.data)).toBe(true);
    expect(historyRes.body.data).toEqual([{ id: validId2, amount: 400000 }]);
    expect(historyRes.body.meta).toEqual({ total: 1, page: 1, limit: 20, totalPages: 1 });

    const postRes = await request(app).post('/api/payments').set('Idempotency-Key', 'k1').send({
      householdId: validId,
      invoiceId: validId2,
      payerName: 'An',
      amount: 100000,
    });
    expect(postRes.status).toBe(403);

    const voidRes = await request(app)
      .post(`/api/payments/${validId}/void`)
      .send({ voidReason: 'Sai số tiền' });
    expect(voidRes.status).toBe(403);
  });

  test('ACCOUNTANT can create payment with Idempotency-Key header (201), replay (200), and void (200)', async () => {
    const { app, mockPaymentService } = buildTestApp('ACCOUNTANT');

    const createRes = await request(app)
      .post('/api/payments')
      .set('Idempotency-Key', 'idem-key-1')
      .send({
        householdId: validId,
        invoiceId: validId2,
        payerName: 'Nguyễn Văn An',
        amount: 400000,
        method: 'CASH',
      });
    expect(createRes.status).toBe(201);
    expect(mockPaymentService.createPayment).toHaveBeenCalledWith(
      expect.objectContaining({ householdId: validId, invoiceId: validId2, amount: 400000 }),
      'idem-key-1',
      'acc-1'
    );

    mockPaymentService.createPayment.mockResolvedValueOnce({
      payment: { id: validId, receiptCode: 'PT-202612-ABCDEF', amount: 400000 },
      idempotentReplay: true,
    });
    const replayRes = await request(app)
      .post('/api/payments')
      .set('Idempotency-Key', 'idem-key-1')
      .send({
        householdId: validId,
        invoiceId: validId2,
        payerName: 'Nguyễn Văn An',
        amount: 400000,
      });
    expect(replayRes.status).toBe(200);

    const voidRes = await request(app)
      .post(`/api/payments/${validId}/void`)
      .send({ voidReason: 'Thu nhầm số tiền' });
    expect(voidRes.status).toBe(200);
    expect(mockPaymentService.voidPayment).toHaveBeenCalledWith(
      validId,
      'Thu nhầm số tiền',
      'acc-1'
    );
  });
});
