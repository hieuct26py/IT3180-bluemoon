const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { validateRequest } = require('../middlewares/validateRequest');
const {
  statsByPeriodQuerySchema,
  voluntaryStatsQuerySchema,
  debtorsQuerySchema,
  v2SummaryQuerySchema,
} = require('../validators/stats.validator');
const defaultController = require('../controllers/stats.controller');

/**
 * Factory tạo router /api/stats với bảo vệ router-level (authenticate + verifyActiveUser + RBAC).
 */
function createStatsRoutes({
  statsController = defaultController,
  authenticate = authMiddleware.authenticate,
  verifyActiveUser = authMiddleware.verifyActiveUser,
  requireRole = authMiddleware.requireRole,
} = {}) {
  const router = express.Router();
  router.use(authenticate, verifyActiveUser);

  router.get(
    '/dashboard',
    requireRole('ADMIN', 'ACCOUNTANT', 'STAFF'),
    statsController.getDashboardStats
  );

  router.get(
    '/by-period',
    requireRole('ADMIN', 'ACCOUNTANT'),
    validateRequest({ query: statsByPeriodQuerySchema }),
    statsController.getStatsByPeriod
  );

  router.get(
    '/voluntary',
    requireRole('ADMIN', 'ACCOUNTANT'),
    validateRequest({ query: voluntaryStatsQuerySchema }),
    statsController.getVoluntaryStats
  );

  router.get(
    '/debtors',
    requireRole('ADMIN', 'ACCOUNTANT', 'STAFF'),
    validateRequest({ query: debtorsQuerySchema }),
    statsController.getDebtors
  );

  router.get(
    '/v2-summary',
    requireRole('ADMIN', 'ACCOUNTANT'),
    validateRequest({ query: v2SummaryQuerySchema }),
    statsController.getV2Summary
  );

  return router;
}

module.exports = createStatsRoutes();
module.exports.createStatsRoutes = createStatsRoutes;
