const rateLimit = require('express-rate-limit');
const { AppError } = require('./errorHandler');

const DEFAULT_FRONTEND_ORIGIN = 'http://localhost:5173';
const DEFAULT_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_GLOBAL_RATE_LIMIT_MAX = 300;
const DEFAULT_AUTH_RATE_LIMIT_MAX = 15;

/**
 * Chuẩn hóa origin: cắt khoảng trắng hai đầu và bỏ dấu `/` cuối chuỗi.
 */
function normalizeOrigin(raw) {
  if (typeof raw !== 'string') {
    return '';
  }
  return raw.trim().replace(/\/+$/, '');
}

/**
 * Phân tích danh sách whitelist origins từ `CORS_ORIGINS` (phân tách dấu phẩy)
 * và `FRONTEND_URL`. Luôn loại bỏ `*` vì không an toàn khi bật `credentials: true`.
 */
function getAllowedOrigins(env = process.env) {
  const candidates = [];

  if (typeof env.CORS_ORIGINS === 'string' && env.CORS_ORIGINS.trim()) {
    candidates.push(...env.CORS_ORIGINS.split(','));
  }
  if (typeof env.FRONTEND_URL === 'string' && env.FRONTEND_URL.trim()) {
    candidates.push(env.FRONTEND_URL);
  }

  const seen = new Set();
  const allowed = [];
  for (const item of candidates) {
    const normalized = normalizeOrigin(item);
    if (!normalized || normalized === '*' || seen.has(normalized)) {
      continue;
    }
    seen.add(normalized);
    allowed.push(normalized);
  }

  if (allowed.length === 0) {
    return [DEFAULT_FRONTEND_ORIGIN];
  }
  return allowed;
}

/**
 * Tạo cấu hình CORS chặt chẽ theo whitelist kèm `credentials: true` cho Dual-Token Cookies.
 */
function createCorsOptions(env = process.env) {
  const allowedOrigins = getAllowedOrigins(env);

  return {
    origin(origin, callback) {
      // Cho phép request không kèm Origin (health probe, server-to-server, curl, Supertest)
      if (!origin) {
        return callback(null, true);
      }
      const normalized = normalizeOrigin(origin);
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(
        new AppError(403, 'CORS_NOT_ALLOWED', 'Origin không được phép truy cập hệ thống.'),
        false
      );
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Idempotency-Key',
      'X-Idempotency-Key',
      'X-Requested-With',
    ],
    exposedHeaders: ['Content-Disposition'],
  };
}

/**
 * Cấu hình Helmet tinh chỉnh cho REST API backend (CSP khóa chặt, HSTS, CORP, Referrer-Policy).
 */
function createHelmetOptions() {
  return {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    referrerPolicy: { policy: 'no-referrer' },
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
    },
  };
}

function parsePositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

/**
 * Tạo Global API Rate Limiter áp dụng cho toàn bộ `/api/*` (trừ readiness probe `/api/health`).
 */
function createGlobalRateLimiter(options = {}, env = process.env) {
  const windowMs =
    options.windowMs ?? parsePositiveInt(env.RATE_LIMIT_WINDOW_MS, DEFAULT_RATE_LIMIT_WINDOW_MS);
  const max = options.max ?? parsePositiveInt(env.RATE_LIMIT_MAX, DEFAULT_GLOBAL_RATE_LIMIT_MAX);

  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: options.skip || ((req) => req.path === '/health' || req.originalUrl === '/api/health'),
    message: {
      success: false,
      data: null,
      meta: null,
      error: {
        code: 'TOO_MANY_REQUESTS',
        message:
          options.errorMessage ||
          'Bạn đã gửi quá nhiều yêu cầu tới hệ thống, vui lòng thử lại sau ít phút.',
      },
    },
  });
}

/**
 * Tạo Rate Limiter riêng cho các endpoint xác thực (`/api/auth/login`, `/refresh`, `/change-password`).
 */
function createAuthRateLimiter(options = {}, env = process.env) {
  const windowMs =
    options.windowMs ?? parsePositiveInt(env.RATE_LIMIT_WINDOW_MS, DEFAULT_RATE_LIMIT_WINDOW_MS);
  const max = options.max ?? parsePositiveInt(env.AUTH_RATE_LIMIT_MAX, DEFAULT_AUTH_RATE_LIMIT_MAX);

  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      data: null,
      meta: null,
      error: {
        code: 'TOO_MANY_REQUESTS',
        message:
          options.errorMessage ||
          'Bạn đã gửi quá nhiều yêu cầu xác thực, vui lòng thử lại sau ít phút.',
      },
    },
  });
}

module.exports = {
  DEFAULT_FRONTEND_ORIGIN,
  normalizeOrigin,
  getAllowedOrigins,
  createCorsOptions,
  createHelmetOptions,
  createGlobalRateLimiter,
  createAuthRateLimiter,
};
