const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { validateRequest } = require('../middlewares/validateRequest');
const {
  listApartmentsQuerySchema,
  createApartmentBodySchema,
} = require('../validators/apartment.validator');
const defaultController = require('../controllers/apartment.controller');

/**
 * Factory tạo router /api/apartments với bảo vệ router-level (authenticate + verifyActiveUser + RBAC).
 */
function createApartmentRoutes({
  apartmentController = defaultController,
  authenticate = authMiddleware.authenticate,
  verifyActiveUser = authMiddleware.verifyActiveUser,
  requireRole = authMiddleware.requireRole,
} = {}) {
  const router = express.Router();
  router.use(authenticate, verifyActiveUser);

  router.get(
    '/',
    requireRole('ADMIN', 'ACCOUNTANT', 'STAFF'),
    validateRequest({ query: listApartmentsQuerySchema }),
    apartmentController.listApartments
  );

  router.post(
    '/',
    requireRole('ADMIN', 'STAFF'),
    validateRequest({ body: createApartmentBodySchema }),
    apartmentController.createApartment
  );

  return router;
}

module.exports = createApartmentRoutes();
module.exports.createApartmentRoutes = createApartmentRoutes;
