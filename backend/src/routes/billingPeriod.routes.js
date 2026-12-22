const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { validateRequest } = require('../middlewares/validateRequest');
const {
  billingPeriodIdParamsSchema,
  listBillingPeriodsQuerySchema,
  createBillingPeriodBodySchema,
  generateInvoicesBodySchema,
  calculateParkingBodySchema,
} = require('../validators/billingPeriod.validator');
const defaultController = require('../controllers/billingPeriod.controller');

/**
 * Factory tạo router /api/billing-periods với bảo vệ authenticate + verifyActiveUser + RBAC.
 */
function createBillingPeriodRoutes({
  billingPeriodController = defaultController,
  authenticate = authMiddleware.authenticate,
  verifyActiveUser = authMiddleware.verifyActiveUser,
  requireRole = authMiddleware.requireRole,
} = {}) {
  const router = express.Router();
  router.use(authenticate, verifyActiveUser);

  router.get(
    '/',
    requireRole('ADMIN', 'ACCOUNTANT', 'STAFF'),
    validateRequest({ query: listBillingPeriodsQuerySchema }),
    billingPeriodController.listBillingPeriods
  );

  router.post(
    '/',
    requireRole('ADMIN', 'ACCOUNTANT'),
    validateRequest({ body: createBillingPeriodBodySchema }),
    billingPeriodController.createBillingPeriod
  );

  router.post(
    '/:id/generate',
    requireRole('ADMIN', 'ACCOUNTANT'),
    validateRequest({ params: billingPeriodIdParamsSchema, body: generateInvoicesBodySchema }),
    billingPeriodController.generateInvoices
  );

  router.post(
    '/:id/calculate-parking',
    requireRole('ADMIN', 'ACCOUNTANT'),
    validateRequest({ params: billingPeriodIdParamsSchema, body: calculateParkingBodySchema }),
    billingPeriodController.calculateParkingFees
  );

  router.patch(
    '/:id/close',
    requireRole('ADMIN', 'ACCOUNTANT'),
    validateRequest({ params: billingPeriodIdParamsSchema }),
    billingPeriodController.closeBillingPeriod
  );

  return router;
}

module.exports = createBillingPeriodRoutes();
module.exports.createBillingPeriodRoutes = createBillingPeriodRoutes;
