const request = require('supertest');
const { z } = require('zod');
const { createApp } = require('../../../src/app');
const {
  AppError,
  notFoundHandler,
  errorHandler,
} = require('../../../src/middlewares/errorHandler');

function createMockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('errorHandler & notFoundHandler', () => {
  const mockReq = { method: 'GET', originalUrl: '/api/users/123' };

  test('handles AppError with custom statusCode, code, message and details', () => {
    const res = createMockRes();
    const err = new AppError(403, 'FORBIDDEN', 'Không đủ quyền', { required: 'ADMIN' });

    errorHandler(err, mockReq, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      data: null,
      meta: null,
      error: {
        code: 'FORBIDDEN',
        message: 'Không đủ quyền',
        details: { required: 'ADMIN' },
      },
    });
  });

  test('handles ZodError with 400 VALIDATION_ERROR', () => {
    const res = createMockRes();
    const schema = z.object({ username: z.string().min(3) });
    let zodErr;
    try {
      schema.parse({ username: 'a' });
    } catch (e) {
      zodErr = e;
    }

    errorHandler(zodErr, mockReq, res, jest.fn());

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

  test('maps Prisma error codes P2002, P2025, P2003 and P2023 to proper HTTP statuses', () => {
    const res2002 = createMockRes();
    errorHandler({ code: 'P2002', meta: { target: ['username'] } }, mockReq, res2002, jest.fn());
    expect(res2002.status).toHaveBeenCalledWith(409);
    expect(res2002.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ code: 'DUPLICATE_ENTRY' }),
      })
    );

    const res2025 = createMockRes();
    errorHandler({ code: 'P2025' }, mockReq, res2025, jest.fn());
    expect(res2025.status).toHaveBeenCalledWith(404);
    expect(res2025.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ code: 'NOT_FOUND' }),
      })
    );

    const res2003 = createMockRes();
    errorHandler({ code: 'P2003' }, mockReq, res2003, jest.fn());
    expect(res2003.status).toHaveBeenCalledWith(400);
    expect(res2003.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ code: 'INVALID_REFERENCE' }),
      })
    );

    const res2023 = createMockRes();
    errorHandler({ code: 'P2023' }, mockReq, res2023, jest.fn());
    expect(res2023.status).toHaveBeenCalledWith(400);
    expect(res2023.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ code: 'INVALID_ID' }),
      })
    );
  });

  test('notFoundHandler returns 404 and unknown errors return 500 without leaking internals', () => {
    const res404 = createMockRes();
    notFoundHandler(mockReq, res404);
    expect(res404.status).toHaveBeenCalledWith(404);
    expect(res404.json).toHaveBeenCalledWith({
      success: false,
      data: null,
      meta: null,
      error: {
        code: 'NOT_FOUND',
        message: 'Không tìm thấy đường dẫn GET /api/users/123',
      },
    });

    const res500 = createMockRes();
    errorHandler(new Error('sensitive db stack'), mockReq, res500, jest.fn());
    expect(res500.status).toHaveBeenCalledWith(500);
    expect(res500.json).toHaveBeenCalledWith({
      success: false,
      data: null,
      meta: null,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Hệ thống đang gặp sự cố, vui lòng thử lại sau.',
      },
    });
  });

  test('maps entity.too.large to 413 PAYLOAD_TOO_LARGE and malformed JSON to 400 INVALID_JSON', async () => {
    const res413 = createMockRes();
    errorHandler({ type: 'entity.too.large', status: 413 }, mockReq, res413, jest.fn());
    expect(res413.status).toHaveBeenCalledWith(413);
    expect(res413.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({ code: 'PAYLOAD_TOO_LARGE' }),
      })
    );

    const res400 = createMockRes();
    const parseErr = new SyntaxError('Unexpected token');
    parseErr.status = 400;
    parseErr.type = 'entity.parse.failed';
    errorHandler(parseErr, mockReq, res400, jest.fn());
    expect(res400.status).toHaveBeenCalledWith(400);
    expect(res400.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({ code: 'INVALID_JSON' }),
      })
    );

    const app = createApp();
    const oversizedPayload = { username: 'admin', padding: 'x'.repeat(1024 * 1024 + 512) };
    const overLimitRes = await request(app).post('/api/auth/login').send(oversizedPayload);
    expect(overLimitRes.status).toBe(413);
    expect(overLimitRes.body.error.code).toBe('PAYLOAD_TOO_LARGE');

    const malformedRes = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"username": "admin",');
    expect(malformedRes.status).toBe(400);
    expect(malformedRes.body.error.code).toBe('INVALID_JSON');
  });
});
