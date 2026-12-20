const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { validateRequest } = require('../middlewares/validateRequest');
const {
  householdIdParamsSchema,
  listHouseholdsQuerySchema,
  createHouseholdBodySchema,
  updateHouseholdBodySchema,
} = require('../validators/household.validator');
const { householdPaymentHistoryQuerySchema } = require('../validators/payment.validator');
const defaultController = require('../controllers/household.controller');
const defaultPaymentController = require('../controllers/payment.controller');

/**
 * Factory tạo router /api/households với bảo vệ router-level (authenticate + verifyActiveUser).
 */
function createHouseholdRoutes({
  householdController = defaultController,
  paymentController = defaultPaymentController,
  authenticate = authMiddleware.authenticate,
  verifyActiveUser = authMiddleware.verifyActiveUser,
  requireRole = authMiddleware.requireRole,
} = {}) {
  const router = express.Router();
  router.use(authenticate, verifyActiveUser);

  router.get(
    '/',
    requireRole('ADMIN', 'ACCOUNTANT', 'STAFF'),
    validateRequest({ query: listHouseholdsQuerySchema }),
    householdController.listHouseholds
  );

  router.get(
    '/:id',
    requireRole('ADMIN', 'ACCOUNTANT', 'STAFF'),
    validateRequest({ params: householdIdParamsSchema }),
    householdController.getHouseholdById
  );

  router.get(
    '/:id/payment-history',
    requireRole('ADMIN', 'ACCOUNTANT', 'STAFF'),
    validateRequest({ params: householdIdParamsSchema, query: householdPaymentHistoryQuerySchema }),
    paymentController.getHouseholdPaymentHistory
  );

  router.post(
    '/',
    requireRole('ADMIN', 'STAFF'),
    validateRequest({ body: createHouseholdBodySchema }),
    householdController.createHousehold
  );

  router.patch(
    '/:id',
    requireRole('ADMIN', 'STAFF'),
    validateRequest({ params: householdIdParamsSchema, body: updateHouseholdBodySchema }),
    householdController.updateHousehold
  );

  return router;
}

module.exports = createHouseholdRoutes();
module.exports.createHouseholdRoutes = createHouseholdRoutes;
