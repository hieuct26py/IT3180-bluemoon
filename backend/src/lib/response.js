function sendSuccess(res, data, statusCode = 200, meta = null) {
  return res.status(statusCode).json({
    success: true,
    data,
    meta,
    error: null,
  });
}

function sendError(res, statusCode, code, message, details) {
  const error = {
    code,
    message,
    ...(details !== undefined ? { details } : {}),
  };
  return res.status(statusCode).json({
    success: false,
    data: null,
    meta: null,
    error,
  });
}

module.exports = { sendSuccess, sendError };
