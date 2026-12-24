const {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  ACCESS_TOKEN_MAX_AGE_MS,
  REFRESH_TOKEN_MAX_AGE_MS,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  hashTokenSha256,
  getTokenIssuedAtMs,
  setAuthCookies,
  clearAuthCookies,
} = require('../../../src/lib/token');

describe('token helper utilities', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-32-characters-min';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-32-characters-min';
    process.env.JWT_ACCESS_EXPIRES_IN = '15m';
    process.env.JWT_REFRESH_EXPIRES_IN = '7d';
    process.env.NODE_ENV = 'test';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  test('signAccessToken and verifyAccessToken sign and decode normalized { sub, role } payload', () => {
    const token = signAccessToken({ id: 'user-uuid-1', role: 'accountant' });
    const decoded = verifyAccessToken(token);

    expect(decoded.sub).toBe('user-uuid-1');
    expect(decoded.role).toBe('ACCOUNTANT');
    expect(typeof decoded.iatMs).toBe('number');
    expect(decoded.exp).toBeGreaterThan(decoded.iat);
  });

  test('getTokenIssuedAtMs prefers iatMs and falls back to iat * 1000', () => {
    expect(getTokenIssuedAtMs({ iat: 1700000000, iatMs: 1700000000500 })).toBe(1700000000500);
    expect(getTokenIssuedAtMs({ iat: 1700000000 })).toBe(1700000000000);
    expect(getTokenIssuedAtMs({})).toBe(0);
    expect(getTokenIssuedAtMs(null)).toBe(0);
  });

  test('signRefreshToken produces unique tokens with jti and verifyRefreshToken rejects wrong secret', () => {
    const user = { id: 'user-uuid-2', role: 'ADMIN' };
    const tokenA = signRefreshToken(user);
    const tokenB = signRefreshToken(user);

    expect(tokenA).not.toBe(tokenB);

    const decoded = verifyRefreshToken(tokenA);
    expect(decoded.sub).toBe('user-uuid-2');
    expect(decoded.role).toBe('ADMIN');
    expect(typeof decoded.jti).toBe('string');

    process.env.JWT_REFRESH_SECRET = 'different-refresh-secret';
    expect(() => verifyRefreshToken(tokenA)).toThrow();
  });

  test('hashTokenSha256 produces deterministic 64-char hex digest and rejects empty input', () => {
    const hash1 = hashTokenSha256('sample-refresh-token');
    const hash2 = hashTokenSha256('sample-refresh-token');
    const hash3 = hashTokenSha256('other-refresh-token');

    expect(hash1).toMatch(/^[a-f0-9]{64}$/);
    expect(hash1).toBe(hash2);
    expect(hash1).not.toBe(hash3);

    expect(() => hashTokenSha256('')).toThrow(TypeError);
    expect(() => hashTokenSha256(null)).toThrow(TypeError);
  });

  test('setAuthCookies and clearAuthCookies configure HttpOnly cookies for development and production', () => {
    const res = {
      cookie: jest.fn(),
      clearCookie: jest.fn(),
    };

    process.env.NODE_ENV = 'development';
    setAuthCookies(res, { accessToken: 'acc-1', refreshToken: 'ref-1' });
    expect(res.cookie).toHaveBeenCalledWith(ACCESS_TOKEN_COOKIE, 'acc-1', {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/',
      maxAge: ACCESS_TOKEN_MAX_AGE_MS,
    });
    expect(res.cookie).toHaveBeenCalledWith(REFRESH_TOKEN_COOKIE, 'ref-1', {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/',
      maxAge: REFRESH_TOKEN_MAX_AGE_MS,
    });

    process.env.NODE_ENV = 'production';
    clearAuthCookies(res);
    expect(res.clearCookie).toHaveBeenCalledWith(ACCESS_TOKEN_COOKIE, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/',
    });
    expect(res.clearCookie).toHaveBeenCalledWith(REFRESH_TOKEN_COOKIE, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/',
    });
  });
});
