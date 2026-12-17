const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { validateRequest } = require('../middlewares/validateRequest');
const {
  listApartmentsQuerySchema,
  createApartmentBodySchema,
} = require('../validators/apartment.validator');
const defaultController = require('../controllers/apartment.controller');

/**
 * Factory tạo router /api/apartments (tương thích cả khi TV1 bổ sung verifyActiveUser).
 */
function createApartmentRoutes({
  apartmentController = defaultController,
  authenticate = authMiddleware.authenticate,
  verifyActiveUser = authMiddleware.verifyActiveUser,
  requireRole = authMiddleware.requireRole,
} = {}) {
  const router = express.Router();
  const protect =
    typeof verifyActiveUser === 'function' ? [authenticate, verifyActiveUser] : [authenticate];

  router.get(
    '/',
    ...protect,
    requireRole('ADMIN', 'ACCOUNTANT', 'STAFF'),
    validateRequest({ query: listApartmentsQuerySchema }),
    apartmentController.listApartments
  );

  router.post(
    '/',
    ...protect,
    requireRole('ADMIN', 'STAFF'),
    validateRequest({ body: createApartmentBodySchema }),
    apartmentController.createApartment
  );

  return router;
}

module.exports = createApartmentRoutes();
module.exports.createApartmentRoutes = createApartmentRoutes;
