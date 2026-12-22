const DEFAULT_FRONTEND_ORIGIN = 'http://localhost:5173';

/**
 * Chuẩn hóa origin: trim khoảng trắng và bỏ dấu `/` ở cuối để so khớp chính xác.
 */
function normalizeOrigin(raw) {
  if (typeof raw !== 'string') {
    return '';
  }
  return raw.trim().replace(/\/+$/, '');
}

/**
 * Phân tích danh sách whitelist origins từ `CORS_ORIGINS` (phân tách bằng dấu phẩy)
 * kết hợp `FRONTEND_URL`. Tuyệt đối bỏ qua `*` để an toàn khi bật `credentials: true`.
 */
function parseAllowedOrigins({ corsOrigins, frontendUrl } = {}) {
  const candidates = [];

  if (typeof corsOrigins === 'string' && corsOrigins.trim()) {
    candidates.push(...corsOrigins.split(','));
  }
  if (typeof frontendUrl === 'string' && frontendUrl.trim()) {
    candidates.push(frontendUrl);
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
 * Tạo cấu hình CORS hỗ trợ nhiều origin (local + Vercel preview/production) kèm credentials.
 */
function createCorsOptions(env = process.env) {
  const allowedOrigins = parseAllowedOrigins({
    corsOrigins: env.CORS_ORIGINS,
    frontendUrl: env.FRONTEND_URL,
  });

  return {
    origin(origin, callback) {
      // Cho phép request không kèm Origin (health check, curl, server-to-server, Supertest)
      if (!origin) {
        return callback(null, true);
      }
      const normalized = normalizeOrigin(origin);
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  };
}

module.exports = {
  DEFAULT_FRONTEND_ORIGIN,
  normalizeOrigin,
  parseAllowedOrigins,
  createCorsOptions,
};
