const { ZodError } = require('zod');
const { sendError } = require('../lib/response');

class AppError extends Error {
  constructor(statusCode, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

/**
 * Middleware xử lý route không tồn tại (404).
 */
function notFoundHandler(req, res) {
  return sendError(
    res,
    404,
    'NOT_FOUND',
    `Không tìm thấy đường dẫn ${req.method} ${req.originalUrl}`
  );
}

/**
 * Global Error Handler: ánh xạ AppError, ZodError và lỗi Prisma sang chuẩn response thống nhất.
 */
function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.code, err.message, err.details);
  }

  if (err instanceof ZodError) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Dữ liệu đầu vào không hợp lệ', err.flatten());
  }

  if (err?.type === 'entity.too.large' || err?.status === 413 || err?.statusCode === 413) {
    return sendError(
      res,
      413,
      'PAYLOAD_TOO_LARGE',
      'Kích thước dữ liệu gửi lên vượt quá giới hạn cho phép (tối đa 1MB).'
    );
  }

  if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && err?.status === 400)) {
    return sendError(
      res,
      400,
      'INVALID_JSON',
      'Định dạng JSON trong phần thân yêu cầu không hợp lệ.'
    );
  }

  // Ánh xạ lỗi Prisma sang mã HTTP và thông báo thân thiện
  if (err?.code === 'P2002') {
    const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : err.meta?.target;
    const message = target
      ? `Dữ liệu '${target}' đã tồn tại trong hệ thống.`
      : 'Dữ liệu đã tồn tại trong hệ thống (trùng lặp giá trị duy nhất).';
    return sendError(res, 409, 'DUPLICATE_ENTRY', message);
  }

  if (err?.code === 'P2025') {
    return sendError(
      res,
      404,
      'NOT_FOUND',
      'Không tìm thấy dữ liệu yêu cầu hoặc bản ghi đã bị xóa.'
    );
  }

  if (err?.code === 'P2003') {
    return sendError(
      res,
      400,
      'INVALID_REFERENCE',
      'Dữ liệu tham chiếu không hợp lệ hoặc không tồn tại.'
    );
  }

  if (
    err?.code === 'P2023' ||
    (typeof err?.message === 'string' && err.message.includes('invalid input syntax for type uuid'))
  ) {
    return sendError(res, 400, 'INVALID_ID', 'Định dạng ID không hợp lệ.');
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error(`[${req?.method || 'UNKNOWN'} ${req?.originalUrl || ''}]`, err);
  }

  const details = process.env.NODE_ENV === 'development' ? { devError: err?.message } : undefined;
  return sendError(
    res,
    500,
    'INTERNAL_SERVER_ERROR',
    'Hệ thống đang gặp sự cố, vui lòng thử lại sau.',
    details
  );
}

module.exports = { AppError, notFoundHandler, errorHandler };
