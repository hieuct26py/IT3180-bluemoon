const jwt = require('jsonwebtoken');
const { AppError } = require('./errorHandler');

function authenticate(req, _res, next) {
  const token = req.cookies?.accessToken || req.headers.authorization?.replace('Bearer ', '');
  if (!token) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục'));
  }

  try {
    const secret = process.env.JWT_ACCESS_SECRET || 'dev-access-secret';
    req.user = jwt.verify(token, secret);
    return next();
  } catch {
    return next(new AppError(401, 'INVALID_TOKEN', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn'));
  }
}

function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Chưa xác thực người dùng'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này'));
    }
    return next();
  };
}

module.exports = { authenticate, requireRole };
