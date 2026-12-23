const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');

const ACCESS_TOKEN_COOKIE = 'accessToken';
const REFRESH_TOKEN_COOKIE = 'refreshToken';
const ACCESS_TOKEN_MAX_AGE_MS = 15 * 60 * 1000;
const REFRESH_TOKEN_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function getAccessSecret() {
  return process.env.JWT_ACCESS_SECRET || process.env.ACCESS_TOKEN_SECRET || 'dev-access-secret';
}

function getRefreshSecret() {
  return process.env.JWT_REFRESH_SECRET || process.env.REFRESH_TOKEN_SECRET || 'dev-refresh-secret';
}

function getAccessExpiresIn() {
  return process.env.JWT_ACCESS_EXPIRES_IN || '15m';
}

function getRefreshExpiresIn() {
  return process.env.JWT_REFRESH_EXPIRES_IN || '7d';
}

function buildTokenPayload(user) {
  return {
    sub: user.id,
    role: String(user.role || 'STAFF').toUpperCase(),
    iatMs: Date.now(),
  };
}

/**
 * Lấy thời điểm phát hành token theo mili giây (ưu tiên claim iatMs, fallback iat * 1000).
 */
function getTokenIssuedAtMs(decoded) {
  if (typeof decoded?.iatMs === 'number' && Number.isFinite(decoded.iatMs)) {
    return decoded.iatMs;
  }
  if (typeof decoded?.iat === 'number' && Number.isFinite(decoded.iat)) {
    return decoded.iat * 1000;
  }
  return 0;
}

/**
 * Ký Access Token ngắn hạn (mặc định 15m) theo chuẩn payload { sub, role }.
 */
function signAccessToken(user) {
  return jwt.sign(buildTokenPayload(user), getAccessSecret(), {
    expiresIn: getAccessExpiresIn(),
  });
}

/**
 * Ký Refresh Token dài hạn (mặc định 7d), gắn jti để tránh trùng SHA-256 khi xoay vòng nhanh.
 */
function signRefreshToken(user) {
  return jwt.sign(
    {
      ...buildTokenPayload(user),
      jti: crypto.randomUUID(),
    },
    getRefreshSecret(),
    { expiresIn: getRefreshExpiresIn() }
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, getAccessSecret());
}

function verifyRefreshToken(token) {
  return jwt.verify(token, getRefreshSecret());
}

/**
 * Băm Refresh Token bằng SHA-256 (64 ký tự hex) trước khi lưu/tra cứu DB.
 */
function hashTokenSha256(token) {
  if (!token || typeof token !== 'string') {
    throw new TypeError('Token cần băm phải là chuỗi không rỗng');
  }
  return crypto.createHash('sha256').update(token).digest('hex');
}

function getCookieOptions(maxAge) {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
    ...(maxAge !== undefined ? { maxAge } : {}),
  };
}

function setAuthCookies(res, { accessToken, refreshToken } = {}) {
  if (accessToken) {
    res.cookie(ACCESS_TOKEN_COOKIE, accessToken, getCookieOptions(ACCESS_TOKEN_MAX_AGE_MS));
  }
  if (refreshToken) {
    res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, getCookieOptions(REFRESH_TOKEN_MAX_AGE_MS));
  }
}

function clearAuthCookies(res) {
  const baseOptions = getCookieOptions();
  res.clearCookie(ACCESS_TOKEN_COOKIE, baseOptions);
  res.clearCookie(REFRESH_TOKEN_COOKIE, baseOptions);
}

module.exports = {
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
  getCookieOptions,
  setAuthCookies,
  clearAuthCookies,
};
