const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { validateRequest } = require('../middlewares/validateRequest');
const { listAuditLogsQuerySchema } = require('../validators/auditLog.validator');
const defaultController = require('../controllers/auditLog.controller');

/**
 * Factory tạo router /api/audit-logs (chỉ dành cho ADMIN).
 */
function createAuditLogRoutes({
  auditLogController = defaultController,
  authenticate = authMiddleware.authenticate,
  verifyActiveUser = authMiddleware.verifyActiveUser,
  requireRole = authMiddleware.requireRole,
} = {}) {
  const router = express.Router();
  router.use(authenticate, verifyActiveUser);

  router.get(
    '/',
    requireRole('ADMIN'),
    validateRequest({ query: listAuditLogsQuerySchema }),
    auditLogController.listAuditLogs
  );

  return router;
}

module.exports = createAuditLogRoutes();
module.exports.createAuditLogRoutes = createAuditLogRoutes;
