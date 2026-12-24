const {
  authenticate,
  createVerifyActiveUser,
  requireRole,
} = require('../../../src/middlewares/authMiddleware');
const { ACCESS_TOKEN_COOKIE, signAccessToken } = require('../../../src/lib/token');
const { AppError } = require('../../../src/middlewares/errorHandler');

describe('authMiddleware (authenticate, verifyActiveUser, requireRole)', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-32-characters-min';
    process.env.JWT_ACCESS_EXPIRES_IN = '15m';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    jest.clearAllMocks();
  });

  test('1. authenticate rejects missing access token with 401 UNAUTHORIZED', () => {
    const req = { cookies: {}, headers: {} };
    const next = jest.fn();

    authenticate(req, {}, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(401);
    expect(err.code).toBe('UNAUTHORIZED');
  });

  test('2. authenticate parses valid cookie or Bearer token and rejects invalid token with 401 INVALID_TOKEN', () => {
    const token = signAccessToken({ id: 'user-uuid-1', role: 'accountant' });

    const reqFromCookie = { cookies: { [ACCESS_TOKEN_COOKIE]: token }, headers: {} };
    const nextCookie = jest.fn();
    authenticate(reqFromCookie, {}, nextCookie);
    expect(nextCookie).toHaveBeenCalledWith();
    expect(reqFromCookie.user.sub).toBe('user-uuid-1');
    expect(reqFromCookie.user.role).toBe('ACCOUNTANT');

    const reqFromHeader = { cookies: {}, headers: { authorization: `Bearer ${token}` } };
    const nextHeader = jest.fn();
    authenticate(reqFromHeader, {}, nextHeader);
    expect(nextHeader).toHaveBeenCalledWith();
    expect(reqFromHeader.user.sub).toBe('user-uuid-1');

    const reqInvalid = { cookies: { [ACCESS_TOKEN_COOKIE]: 'invalid.jwt.token' }, headers: {} };
    const nextInvalid = jest.fn();
    authenticate(reqInvalid, {}, nextInvalid);
    const err = nextInvalid.mock.calls[0][0];
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(401);
    expect(err.code).toBe('INVALID_TOKEN');
  });

  test('3. verifyActiveUser blocks DISABLED or missing user with 401 ACCOUNT_DISABLED', async () => {
    const userRepo = {
      findById: jest
        .fn()
        .mockResolvedValueOnce({ id: 'user-1', status: 'DISABLED', role: 'STAFF' })
        .mockResolvedValueOnce(null),
    };
    const verifyActiveUser = createVerifyActiveUser(userRepo);

    const nextDisabled = jest.fn();
    await verifyActiveUser({ user: { sub: 'user-1', role: 'STAFF', iat: 2000 } }, {}, nextDisabled);
    const errDisabled = nextDisabled.mock.calls[0][0];
    expect(errDisabled).toBeInstanceOf(AppError);
    expect(errDisabled.statusCode).toBe(401);
    expect(errDisabled.code).toBe('ACCOUNT_DISABLED');

    const nextMissing = jest.fn();
    await verifyActiveUser(
      { user: { sub: 'user-404', role: 'STAFF', iat: 2000 } },
      {},
      nextMissing
    );
    const errMissing = nextMissing.mock.calls[0][0];
    expect(errMissing).toBeInstanceOf(AppError);
    expect(errMissing.statusCode).toBe(401);
    expect(errMissing.code).toBe('ACCOUNT_DISABLED');
  });

  test('4. verifyActiveUser rejects token issued before passwordChangedAt with 401 INVALID_TOKEN', async () => {
    const passwordChangedAt = new Date('2026-12-17T10:00:00.000Z');
    const issuedBeforeSec = Math.floor(passwordChangedAt.getTime() / 1000) - 60;

    const userRepo = {
      findById: jest.fn().mockResolvedValue({
        id: 'user-1',
        status: 'ACTIVE',
        role: 'STAFF',
        passwordChangedAt,
      }),
    };
    const verifyActiveUser = createVerifyActiveUser(userRepo);
    const next = jest.fn();

    await verifyActiveUser(
      { user: { sub: 'user-1', role: 'STAFF', iat: issuedBeforeSec } },
      {},
      next
    );

    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(401);
    expect(err.code).toBe('INVALID_TOKEN');
  });

  test('5. verifyActiveUser allows ACTIVE user with valid iat and syncs latest role from DB', async () => {
    const passwordChangedAt = new Date('2026-12-17T10:00:00.000Z');
    const issuedAtSec = Math.floor(passwordChangedAt.getTime() / 1000);

    const userRepo = {
      findById: jest.fn().mockResolvedValue({
        id: 'user-1',
        status: 'ACTIVE',
        role: 'ADMIN',
        passwordChangedAt,
      }),
    };
    const verifyActiveUser = createVerifyActiveUser(userRepo);
    const req = { user: { sub: 'user-1', role: 'STAFF', iat: issuedAtSec } };
    const next = jest.fn();

    await verifyActiveUser(req, {}, next);

    expect(next).toHaveBeenCalledWith();
    expect(req.user.role).toBe('ADMIN');
  });

  test('5b. verifyActiveUser handles same-second passwordChangedAt using iatMs', async () => {
    const passwordChangedAt = new Date('2026-12-20T03:00:00.500Z');
    const sec = Math.floor(passwordChangedAt.getTime() / 1000);

    const userRepo = {
      findById: jest.fn().mockResolvedValue({
        id: 'user-1',
        status: 'ACTIVE',
        role: 'ACCOUNTANT',
        passwordChangedAt,
      }),
    };
    const verifyActiveUser = createVerifyActiveUser(userRepo);

    const nextBefore = jest.fn();
    await verifyActiveUser(
      { user: { sub: 'user-1', role: 'ACCOUNTANT', iat: sec, iatMs: passwordChangedAt.getTime() - 100 } },
      {},
      nextBefore
    );
    expect(nextBefore.mock.calls[0][0]).toMatchObject({
      statusCode: 401,
      code: 'INVALID_TOKEN',
    });

    const nextSame = jest.fn();
    await verifyActiveUser(
      { user: { sub: 'user-1', role: 'ACCOUNTANT', iat: sec, iatMs: passwordChangedAt.getTime() } },
      {},
      nextSame
    );
    expect(nextSame).toHaveBeenCalledWith();

    const nextAfter = jest.fn();
    await verifyActiveUser(
      { user: { sub: 'user-1', role: 'ACCOUNTANT', iat: sec, iatMs: passwordChangedAt.getTime() + 100 } },
      {},
      nextAfter
    );
    expect(nextAfter).toHaveBeenCalledWith();
  });

  test('6. requireRole allows matching role and rejects unauthorized/forbidden requests', () => {
    const guard = requireRole('ADMIN', 'ACCOUNTANT');

    const nextOk = jest.fn();
    guard({ user: { sub: 'u1', role: 'accountant' } }, {}, nextOk);
    expect(nextOk).toHaveBeenCalledWith();

    const nextForbidden = jest.fn();
    guard({ user: { sub: 'u2', role: 'STAFF' } }, {}, nextForbidden);
    expect(nextForbidden.mock.calls[0][0]).toMatchObject({
      statusCode: 403,
      code: 'FORBIDDEN',
    });

    const nextUnauth = jest.fn();
    guard({}, {}, nextUnauth);
    expect(nextUnauth.mock.calls[0][0]).toMatchObject({
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
  });
});
