const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { validateRequest } = require('../middlewares/validateRequest');
const {
  monthlyReportQuerySchema,
  voluntaryReportQuerySchema,
  utilityReportQuerySchema,
} = require('../validators/report.validator');
const defaultController = require('../controllers/report.controller');

/**
 * Factory tạo router /api/reports bảo vệ bởi authenticate + verifyActiveUser + RBAC.
 */
function createReportRoutes({
  reportController = defaultController,
  authenticate = authMiddleware.authenticate,
  verifyActiveUser = authMiddleware.verifyActiveUser,
  requireRole = authMiddleware.requireRole,
} = {}) {
  const router = express.Router();
  router.use(authenticate, verifyActiveUser);

  router.get(
    '/export/monthly',
    requireRole('ADMIN', 'ACCOUNTANT'),
    validateRequest({ query: monthlyReportQuerySchema }),
    reportController.exportMonthlyReport
  );

  router.get(
    '/export/voluntary',
    requireRole('ADMIN', 'ACCOUNTANT'),
    validateRequest({ query: voluntaryReportQuerySchema }),
    reportController.exportVoluntaryReport
  );

  router.get(
    '/export/utilities',
    requireRole('ADMIN', 'ACCOUNTANT'),
    validateRequest({ query: utilityReportQuerySchema }),
    reportController.exportUtilityReport
  );

  return router;
}

module.exports = createReportRoutes();
module.exports.createReportRoutes = createReportRoutes;
