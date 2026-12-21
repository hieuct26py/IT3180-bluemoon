const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { validateRequest } = require('../middlewares/validateRequest');
const {
  vehicleIdParamsSchema,
  listVehiclesQuerySchema,
  createVehicleBodySchema,
  updateVehicleBodySchema,
  unregisterVehicleQuerySchema,
} = require('../validators/vehicle.validator');
const defaultController = require('../controllers/vehicle.controller');

/**
 * Factory tạo router /api/vehicles với bảo vệ router-level (authenticate + verifyActiveUser + RBAC).
 */
function createVehicleRoutes({
  vehicleController = defaultController,
  authenticate = authMiddleware.authenticate,
  verifyActiveUser = authMiddleware.verifyActiveUser,
  requireRole = authMiddleware.requireRole,
} = {}) {
  const router = express.Router();
  router.use(authenticate, verifyActiveUser);

  router.get(
    '/',
    requireRole('ADMIN', 'ACCOUNTANT', 'STAFF'),
    validateRequest({ query: listVehiclesQuerySchema }),
    vehicleController.listVehicles
  );

  router.post(
    '/',
    requireRole('ADMIN', 'STAFF'),
    validateRequest({ body: createVehicleBodySchema }),
    vehicleController.createVehicle
  );

  router.patch(
    '/:id',
    requireRole('ADMIN', 'STAFF'),
    validateRequest({ params: vehicleIdParamsSchema, body: updateVehicleBodySchema }),
    vehicleController.updateVehicle
  );

  router.delete(
    '/:id',
    requireRole('ADMIN', 'STAFF'),
    validateRequest({ params: vehicleIdParamsSchema, query: unregisterVehicleQuerySchema }),
    vehicleController.unregisterVehicle
  );

  return router;
}

module.exports = createVehicleRoutes();
module.exports.createVehicleRoutes = createVehicleRoutes;
