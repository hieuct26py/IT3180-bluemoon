const express = require('express');
const request = require('supertest');

jest.mock('../../../src/lib/prisma', () => ({
  prisma: {
    $queryRaw: jest.fn(),
  },
}));

const { prisma } = require('../../../src/lib/prisma');
const healthRoutes = require('../../../src/routes/health.routes');

describe('GET /api/health readiness probe', () => {
  const app = express();
  app.use('/api/health', healthRoutes);

  test('returns 200 and database=up when PostgreSQL responds to SELECT 1', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{ '?column?': 1 }]);

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(res.body).toEqual({
      success: true,
      data: {
        status: 'ok',
        service: 'bluemoon-backend',
        database: 'up',
        uptimeSeconds: expect.any(Number),
        timestamp: expect.any(String),
      },
      meta: null,
      error: null,
    });
  });

  test('returns 503 SERVICE_UNAVAILABLE and database=down when PostgreSQL fails', async () => {
    prisma.$queryRaw.mockRejectedValueOnce(new Error('Connection refused'));

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(503);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(res.body).toEqual({
      success: false,
      data: null,
      meta: null,
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Kết nối cơ sở dữ liệu chưa sẵn sàng',
        details: {
          status: 'degraded',
          service: 'bluemoon-backend',
          database: 'down',
          uptimeSeconds: expect.any(Number),
          timestamp: expect.any(String),
        },
      },
    });
  });

  test('returns valid ISO timestamp and non-negative uptimeSeconds', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{ '?column?': 1 }]);

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(Number.isNaN(Date.parse(res.body.data.timestamp))).toBe(false);
    expect(res.body.data.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });
});
