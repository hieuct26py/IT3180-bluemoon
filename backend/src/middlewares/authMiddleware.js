const { ACCESS_TOKEN_COOKIE, verifyAccessToken } = require('../lib/token');
const { PrismaUserRepository } = require('../repositories/prisma/PrismaUserRepository');
const { AppError } = require('./errorHandler');

/**
 * Trích xuất Access Token ưu tiên từ HttpOnly Cookie, fallback sang header Authorization Bearer.
 */
function extractAccessToken(req) {
  const cookieToken = req.cookies?.[ACCESS_TOKEN_COOKIE];
  if (cookieToken && typeof cookieToken === 'string') {
    return cookieToken.trim();
  }

  const authHeader = req.headers?.authorization;
  if (typeof authHeader === 'string') {
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (match && match[1]) {
      return match[1].trim();
    }
  }

  return null;
}

/**
 * Middleware xác thực Access Token từ Cookie hoặc Authorization header.
 */
function authenticate(req, _res, next) {
  const token = extractAccessToken(req);
  if (!token) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục'));
  }

  try {
    const decoded = verifyAccessToken(token);
    if (!decoded || !decoded.sub) {
      return next(
        new AppError(401, 'INVALID_TOKEN', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn')
      );
    }

    req.user = {
      ...decoded,
      sub: decoded.sub,
      role: String(decoded.role || '').toUpperCase(),
    };
    return next();
  } catch {
    return next(new AppError(401, 'INVALID_TOKEN', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn'));
  }
}

/**
 * Factory tạo middleware verifyActiveUser (hỗ trợ inject Repository khi viết Unit Test).
 * Chặn tài khoản bị Soft-Disable, chặn Access Token cấp trước passwordChangedAt và đồng bộ role mới nhất từ DB.
 */
function createVerifyActiveUser(userRepository = new PrismaUserRepository()) {
  return async function verifyActiveUserMiddleware(req, _res, next) {
    try {
      if (!req.user || !req.user.sub) {
        return next(new AppError(401, 'UNAUTHORIZED', 'Không tìm thấy thông tin xác thực'));
      }

      const user = await userRepository.findById(req.user.sub, {
        select: {
          id: true,
          status: true,
          role: true,
          passwordChangedAt: true,
        },
      });

      if (!user || user.status !== 'ACTIVE') {
        return next(new AppError(401, 'ACCOUNT_DISABLED', 'Tài khoản của bạn đã bị vô hiệu hóa'));
      }

      if (user.passwordChangedAt) {
        const changedAtMs = new Date(user.passwordChangedAt).getTime();
        const issuedAtMs = typeof req.user.iat === 'number' ? req.user.iat * 1000 : 0;
        if (issuedAtMs < changedAtMs) {
          return next(
            new AppError(401, 'INVALID_TOKEN', 'Mật khẩu đã được thay đổi, vui lòng đăng nhập lại')
          );
        }
      }

      // Đồng bộ lại role mới nhất từ DB vào req (phòng trường hợp Admin vừa thay đổi vai trò)
      req.user.role = String(user.role || '').toUpperCase();
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

const verifyActiveUser = createVerifyActiveUser();

/**
 * Middleware phân quyền RBAC theo vai trò (ADMIN, ACCOUNTANT, STAFF).
 */
function requireRole(...roles) {
  const allowedRoles = roles.map((role) => String(role).trim().toUpperCase()).filter(Boolean);
  if (allowedRoles.length === 0) {
    throw new Error('requireRole requires at least one allowed role');
  }

  function requireRoleGuard(req, _res, next) {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Chưa xác thực người dùng'));
    }

    const currentRole = String(req.user.role || '').toUpperCase();
    if (!allowedRoles.includes(currentRole)) {
      return next(new AppError(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này'));
    }

    return next();
  }

  requireRoleGuard.allowedRoles = Object.freeze([...allowedRoles]);
  return requireRoleGuard;
}

module.exports = {
  authenticate,
  verifyActiveUser,
  createVerifyActiveUser,
  requireRole,
};
