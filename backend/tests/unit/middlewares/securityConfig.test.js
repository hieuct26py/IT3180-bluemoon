const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const request = require('supertest');
const { errorHandler } = require('../../../src/middlewares/errorHandler');
const {
  DEFAULT_FRONTEND_ORIGIN,
  getAllowedOrigins,
  createCorsOptions,
  createHelmetOptions,
  createGlobalRateLimiter,
  createAuthRateLimiter,
} = require('../../../src/middlewares/security');

describe('HTTP Security Middleware Config (CORS, Helmet, Rate Limiters)', () => {
  test('getAllowedOrigins and createCorsOptions normalize whitelist, strip wildcard *, and allow no-Origin requests', () => {
    expect(getAllowedOrigins({})).toEqual([DEFAULT_FRONTEND_ORIGIN]);

    const origins = getAllowedOrigins({
      FRONTEND_URL: 'https://bluemoon.vercel.app/',
      CORS_ORIGINS: ' *, http://localhost:5173/ , https://preview.bluemoon.vercel.app, * ',
    });

    expect(origins).toEqual([
      'http://localhost:5173',
      'https://preview.bluemoon.vercel.app',
      'https://bluemoon.vercel.app',
    ]);
    expect(origins).not.toContain('*');

    const corsOptions = createCorsOptions({ FRONTEND_URL: 'https://bluemoon.vercel.app/' });
    expect(corsOptions.credentials).toBe(true);
    expect(corsOptions.allowedHeaders).toEqual(
      expect.arrayContaining(['Content-Type', 'Authorization', 'Idempotency-Key'])
    );
    expect(corsOptions.exposedHeaders).toContain('Content-Disposition');

    const noOriginCallback = jest.fn();
    corsOptions.origin(undefined, noOriginCallback);
    expect(noOriginCallback).toHaveBeenCalledWith(null, true);
  });

  test('createCorsOptions allows whitelisted origin with credentials and rejects untrusted origin with 403 CORS_NOT_ALLOWED', async () => {
    const app = express();
    app.use(cors(createCorsOptions({ FRONTEND_URL: 'http://localhost:5173' })));
    app.get('/api/ping', (req, res) => {
      res.status(200).json({ success: true, data: { ok: true }, meta: null, error: null });
    });
    app.use(errorHandler);

    const allowedRes = await request(app).get('/api/ping').set('Origin', 'http://localhost:5173');
    expect(allowedRes.status).toBe(200);
    expect(allowedRes.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(allowedRes.headers['access-control-allow-credentials']).toBe('true');

    const blockedRes = await request(app)
      .get('/api/ping')
      .set('Origin', 'https://evil.example.com');
    expect(blockedRes.status).toBe(403);
    expect(blockedRes.headers['access-control-allow-origin']).toBeUndefined();
    expect(blockedRes.body).toEqual({
      success: false,
      data: null,
      meta: null,
      error: {
        code: 'CORS_NOT_ALLOWED',
        message: expect.any(String),
      },
    });
  });

  test('createHelmetOptions strips x-powered-by and enforces strict API security headers', async () => {
    const app = express();
    app.disable('x-powered-by');
    app.use(helmet(createHelmetOptions()));
    app.get('/api/ping', (req, res) => {
      res.status(200).json({ ok: true });
    });

    const res = await request(app).get('/api/ping');

    expect(res.status).toBe(200);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'");
  });

  test('createGlobalRateLimiter skips /api/health and returns 429 TOO_MANY_REQUESTS on excess API/Auth calls', async () => {
    const app = express();
    app.set('trust proxy', 1);
    app.use('/api', createGlobalRateLimiter({ windowMs: 60 * 1000, max: 2 }));
    app.get('/api/health', (req, res) => res.status(200).json({ ok: true }));
    app.get('/api/ping', (req, res) => res.status(200).json({ ok: true }));

    // /api/health is skipped by global limiter
    for (let i = 0; i < 3; i += 1) {
      const healthRes = await request(app).get('/api/health');
      expect(healthRes.status).toBe(200);
    }

    // Global limiter allows 2 requests and blocks the 3rd
    expect((await request(app).get('/api/ping')).status).toBe(200);
    expect((await request(app).get('/api/ping')).status).toBe(200);
    const globalBlocked = await request(app).get('/api/ping');
    expect(globalBlocked.status).toBe(429);
    expect(globalBlocked.body).toEqual({
      success: false,
      data: null,
      meta: null,
      error: {
        code: 'TOO_MANY_REQUESTS',
        message: expect.any(String),
      },
    });

    // Auth limiter on its own app allows 1 request and blocks the 2nd
    const authApp = express();
    authApp.set('trust proxy', 1);
    authApp.post(
      '/api/auth/login',
      createAuthRateLimiter({ windowMs: 60 * 1000, max: 1 }),
      (req, res) => res.status(200).json({ ok: true })
    );

    const authFirst = await request(authApp).post('/api/auth/login');
    expect(authFirst.status).toBe(200);
    const authBlocked = await request(authApp).post('/api/auth/login');
    expect(authBlocked.status).toBe(429);
    expect(authBlocked.body.error.code).toBe('TOO_MANY_REQUESTS');
  });
});
