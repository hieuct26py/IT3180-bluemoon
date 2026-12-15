const { z } = require('zod');
const { validateRequest } = require('../../../src/middlewares/validateRequest');

function createMockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('validateRequest middleware', () => {
  test('validates req.body, applies transforms/defaults and calls next()', () => {
    const middleware = validateRequest({
      body: z.object({
        username: z.string().trim().min(3),
        role: z.enum(['ADMIN', 'STAFF']).default('STAFF'),
      }),
    });

    const req = { body: { username: '  admin  ' }, params: {}, query: {} };
    const res = createMockRes();
    const next = jest.fn();

    middleware(req, res, next);

    expect(req.body).toEqual({ username: 'admin', role: 'STAFF' });
    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  test('validates and coerces req.params and req.query together', () => {
    const middleware = validateRequest({
      params: z.object({ id: z.string().uuid() }),
      query: z.object({
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(100).default(20),
      }),
    });

    const uuid = '11111111-1111-4111-8111-111111111111';
    const req = { params: { id: uuid }, query: { page: '2', limit: '50' }, body: {} };
    const res = createMockRes();
    const next = jest.fn();

    middleware(req, res, next);

    expect(req.params).toEqual({ id: uuid });
    expect(req.query).toEqual({ page: 2, limit: 50 });
    expect(next).toHaveBeenCalledTimes(1);
  });

  test('returns 400 VALIDATION_ERROR on invalid req.body without calling next()', () => {
    const middleware = validateRequest({
      body: z.object({
        username: z.string().min(4),
      }),
    });

    const req = { body: { username: 'ab' }, params: {}, query: {} };
    const res = createMockRes();
    const next = jest.fn();

    middleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        data: null,
        meta: null,
        error: expect.objectContaining({
          code: 'VALIDATION_ERROR',
          message: 'Dữ liệu đầu vào không hợp lệ',
        }),
      })
    );
  });

  test('returns 400 VALIDATION_ERROR when req.params or req.query fails validation', () => {
    const middleware = validateRequest({
      params: z.object({ id: z.string().uuid() }),
      query: z.object({ page: z.coerce.number().int().min(1) }),
    });

    const req = { params: { id: 'not-a-uuid' }, query: { page: '0' }, body: {} };
    const res = createMockRes();
    const next = jest.fn();

    middleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      })
    );
  });
});
