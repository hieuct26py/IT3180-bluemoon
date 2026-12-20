const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { validateRequest } = require('../middlewares/validateRequest');
const {
  paymentIdParamsSchema,
  listPaymentsQuerySchema,
  createPaymentBodySchema,
  voidPaymentBodySchema,
} = require('../validators/payment.validator');
const defaultController = require('../controllers/payment.controller');

/**
 * Factory tạo router /api/payments bảo vệ bởi authenticate + verifyActiveUser + RBAC.
 */
function createPaymentRoutes({
  paymentController = defaultController,
  authenticate = authMiddleware.authenticate,
  verifyActiveUser = authMiddleware.verifyActiveUser,
  requireRole = authMiddleware.requireRole,
} = {}) {
  const router = express.Router();
  router.use(authenticate, verifyActiveUser);

  router.get(
    '/',
    requireRole('ADMIN', 'ACCOUNTANT', 'STAFF'),
    validateRequest({ query: listPaymentsQuerySchema }),
    paymentController.listPayments
  );

  router.post(
    '/',
    requireRole('ADMIN', 'ACCOUNTANT'),
    validateRequest({ body: createPaymentBodySchema }),
    paymentController.createPayment
  );

  router.get(
    '/:id/receipt',
    requireRole('ADMIN', 'ACCOUNTANT', 'STAFF'),
    validateRequest({ params: paymentIdParamsSchema }),
    paymentController.getPaymentReceipt
  );

  router.post(
    '/:id/void',
    requireRole('ADMIN', 'ACCOUNTANT'),
    validateRequest({ params: paymentIdParamsSchema, body: voidPaymentBodySchema }),
    paymentController.voidPayment
  );

  return router;
}

module.exports = createPaymentRoutes();
module.exports.createPaymentRoutes = createPaymentRoutes;
