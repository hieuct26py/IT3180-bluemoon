const { sendSuccess, sendError } = require('../../../src/lib/response');

function createMockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('response helper', () => {
  test('sendSuccess returns status 200 and standard success payload by default', () => {
    const res = createMockRes();
    sendSuccess(res, { id: 'u1' });

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: { id: 'u1' },
      meta: null,
      error: null,
    });
  });

  test('sendSuccess supports custom status code and pagination meta', () => {
    const res = createMockRes();
    const meta = { page: 1, limit: 20, total: 42 };
    sendSuccess(res, [{ id: 'a1' }], 201, meta);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: [{ id: 'a1' }],
      meta,
      error: null,
    });
  });

  test('sendError omits details property when details is undefined', () => {
    const res = createMockRes();
    sendError(res, 401, 'UNAUTHORIZED', 'Chưa đăng nhập');

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      data: null,
      meta: null,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Chưa đăng nhập',
      },
    });
  });

  test('sendError includes details when provided', () => {
    const res = createMockRes();
    const details = { fieldErrors: { username: ['Required'] } };
    sendError(res, 400, 'VALIDATION_ERROR', 'Dữ liệu đầu vào không hợp lệ', details);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      data: null,
      meta: null,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Dữ liệu đầu vào không hợp lệ',
        details,
      },
    });
  });
});
