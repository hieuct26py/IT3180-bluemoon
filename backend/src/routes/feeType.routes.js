const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { validateRequest } = require('../middlewares/validateRequest');
const {
  feeTypeIdParamsSchema,
  listFeeTypesQuerySchema,
  createFeeTypeBodySchema,
  updateFeeTypeBodySchema,
} = require('../validators/feeType.validator');
const defaultController = require('../controllers/feeType.controller');

/**
 * Factory tạo router /api/fee-types bảo vệ bởi authenticate + verifyActiveUser + RBAC.
 */
function createFeeTypeRoutes({
  feeTypeController = defaultController,
  authenticate = authMiddleware.authenticate,
  verifyActiveUser = authMiddleware.verifyActiveUser,
  requireRole = authMiddleware.requireRole,
} = {}) {
  const router = express.Router();
  router.use(authenticate, verifyActiveUser);

  router.get(
    '/',
    requireRole('ADMIN', 'ACCOUNTANT', 'STAFF'),
    validateRequest({ query: listFeeTypesQuerySchema }),
    feeTypeController.listFeeTypes
  );

  router.post(
    '/',
    requireRole('ADMIN', 'ACCOUNTANT'),
    validateRequest({ body: createFeeTypeBodySchema }),
    feeTypeController.createFeeType
  );

  router.patch(
    '/:id',
    requireRole('ADMIN', 'ACCOUNTANT'),
    validateRequest({ params: feeTypeIdParamsSchema, body: updateFeeTypeBodySchema }),
    feeTypeController.updateFeeType
  );

  router.delete(
    '/:id',
    requireRole('ADMIN', 'ACCOUNTANT'),
    validateRequest({ params: feeTypeIdParamsSchema }),
    feeTypeController.deleteFeeType
  );

  return router;
}

module.exports = createFeeTypeRoutes();
module.exports.createFeeTypeRoutes = createFeeTypeRoutes;
