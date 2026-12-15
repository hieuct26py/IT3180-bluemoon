const { ZodError } = require('zod');
const { sendError } = require('../lib/response');

/**
 * Middleware validate req.params, req.query, req.body bằng Zod schema.
 * Gán lại dữ liệu đã parse/coerce vào req trước khi đi tiếp tới Controller.
 */
function validateRequest(schemas = {}) {
  return (req, res, next) => {
    try {
      if (schemas.params) {
        req.params = schemas.params.parse(req.params);
      }
      if (schemas.query) {
        req.query = schemas.query.parse(req.query);
      }
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      return next();
    } catch (err) {
      if (err instanceof ZodError) {
        return sendError(
          res,
          400,
          'VALIDATION_ERROR',
          'Dữ liệu đầu vào không hợp lệ',
          err.flatten()
        );
      }
      return next(err);
    }
  };
}

module.exports = { validateRequest };
