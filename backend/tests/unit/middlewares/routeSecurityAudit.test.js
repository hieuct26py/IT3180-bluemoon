const express = require('express');
const request = require('supertest');
const { createApp } = require('../../../src/app');
const { createApartmentRoutes } = require('../../../src/routes/apartment.routes');
const { requireRole } = require('../../../src/middlewares/authMiddleware');
const { errorHandler } = require('../../../src/middlewares/errorHandler');

const PUBLIC_ENDPOINTS = new Set([
  'GET /api/health',
  'POST /api/auth/login',
  'POST /api/auth/logout',
  'POST /api/auth/refresh',
]);

const AUTHENTICATED_SELF_ENDPOINTS = new Set([
  'GET /api/auth/me',
  'PATCH /api/auth/change-password',
]);

const ADMIN_ONLY_ENDPOINTS = new Set([
  'GET /api/audit-logs',
  'GET /api/users',
  'POST /api/users',
  'PATCH /api/users/:id/role',
  'PATCH /api/users/:id/status',
]);

const VALID_ROLES = new Set(['ADMIN', 'ACCOUNTANT', 'STAFF']);

function extractMountPrefix(layer) {
  if (!layer.regexp) {
    return '';
  }
  const source = layer.regexp.source;
  const match = source.match(/^\^\\(\/[a-zA-Z0-9_\-\\/]+?)\\\/\?\(\?=\\\/\|\$\)/);
  if (!match) {
    return '';
  }
  return match[1].replace(/\\\//g, '/');
}

function joinPaths(prefix, routePath) {
  const cleanPrefix = prefix === '/' ? '' : prefix.replace(/\/+$/, '');
  const cleanPath = routePath === '/' ? '' : routePath;
  const combined = `${cleanPrefix}${cleanPath}` || '/';
  return combined.replace(/\/{2,}/g, '/');
}

function collectMountedEndpoints(app) {
  const endpoints = [];
  const rootStack = app?._router?.stack || [];

  for (const layer of rootStack) {
    if (layer.name !== 'router' || !layer.handle?.stack) {
      continue;
    }

    const prefix = extractMountPrefix(layer);
    const routerMiddlewares = [];

    for (const subLayer of layer.handle.stack) {
      if (!subLayer.route) {
        if (typeof subLayer.handle === 'function') {
          routerMiddlewares.push(subLayer.handle);
        }
        continue;
      }

      const routePath = subLayer.route.path;
      const fullPath = joinPaths(prefix, routePath);
      const routeHandlers = subLayer.route.stack.map((s) => s.handle);
      const allHandlers = [...routerMiddlewares, ...routeHandlers];

      const methods = Object.keys(subLayer.route.methods)
        .filter((m) => subLayer.route.methods[m])
        .map((m) => m.toUpperCase());

      for (const method of methods) {
        endpoints.push({
          key: `${method} ${fullPath}`,
          method,
          path: fullPath,
          handlers: allHandlers,
          handlerNames: allHandlers.map((fn) => fn.name || 'anonymous'),
        });
      }
    }
  }

  return endpoints;
}

describe('Route Security Audit (authenticate, verifyActiveUser, requireRole)', () => {
  const app = createApp();
  const endpoints = collectMountedEndpoints(app);

  test('1. only explicit public allowlist endpoints are unauthenticated', () => {
    expect(endpoints.length).toBeGreaterThanOrEqual(45);

    const unauthenticated = endpoints
      .filter((ep) => !ep.handlerNames.includes('authenticate'))
      .map((ep) => ep.key)
      .sort();

    expect(unauthenticated).toEqual([...PUBLIC_ENDPOINTS].sort());
  });

  test('2. every protected endpoint enforces authenticate followed by verifyActiveUserMiddleware', () => {
    const protectedEndpoints = endpoints.filter((ep) => !PUBLIC_ENDPOINTS.has(ep.key));

    for (const ep of protectedEndpoints) {
      const authIdx = ep.handlerNames.indexOf('authenticate');
      const activeIdx = ep.handlerNames.indexOf('verifyActiveUserMiddleware');

      expect(authIdx).toBeGreaterThanOrEqual(0);
      expect(activeIdx).toBeGreaterThan(authIdx);
    }
  });

  test('3. every protected resource endpoint enforces requireRoleGuard with valid roles and strict ADMIN-only sensitive routes', () => {
    const resourceEndpoints = endpoints.filter(
      (ep) => !PUBLIC_ENDPOINTS.has(ep.key) && !AUTHENTICATED_SELF_ENDPOINTS.has(ep.key)
    );

    for (const ep of resourceEndpoints) {
      const roleGuard = ep.handlers.find((fn) => fn.name === 'requireRoleGuard');
      expect(roleGuard).toBeDefined();
      expect(Array.isArray(roleGuard.allowedRoles)).toBe(true);
      expect(roleGuard.allowedRoles.length).toBeGreaterThan(0);

      for (const role of roleGuard.allowedRoles) {
        expect(VALID_ROLES.has(role)).toBe(true);
      }

      if (ADMIN_ONLY_ENDPOINTS.has(ep.key)) {
        expect(roleGuard.allowedRoles).toEqual(['ADMIN']);
      }
    }
  });

  test('4. apartment router enforces verifyActiveUser unconditionally and requireRole fails closed when empty', async () => {
    expect(() => requireRole()).toThrow('requireRole requires at least one allowed role');

    const callOrder = [];
    const testApp = express();
    testApp.use(express.json());
    testApp.use(
      '/api/apartments',
      createApartmentRoutes({
        apartmentController: {
          listApartments: (_req, res) => res.json({ success: true }),
          createApartment: (_req, res) => res.json({ success: true }),
        },
        authenticate: (req, _res, next) => {
          callOrder.push('authenticate');
          req.user = { sub: 'user-1', role: 'ADMIN' };
          next();
        },
        verifyActiveUser: (_req, _res, next) => {
          callOrder.push('verifyActiveUser');
          next();
        },
        requireRole,
      })
    );
    testApp.use(errorHandler);

    const res = await request(testApp).get('/api/apartments');
    expect(res.status).toBe(200);
    expect(callOrder).toEqual(['authenticate', 'verifyActiveUser']);
  });
});
